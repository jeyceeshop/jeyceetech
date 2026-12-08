import {
 createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual
} from 'node:crypto';
import {promisify} from 'node:util';
import {staffPermissions} from '../src/staff-permissions.js';

const derive = promisify(scrypt);
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const usernamePattern = /^[a-z0-9][a-z0-9._-]{2,39}$/;
const ownerPinPattern = /^\d{6}$/;
const generatedPinPattern = /^\d{8}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const stepDuration = 30_000;

export function staffError(message, status = 400) {
 return Object.assign(Error(message), {status});
}

export function normalizeUsername(value) {
 return typeof value === 'string' ? value.trim().toLowerCase().slice(0, 100) : '';
}

function profileFields(data) {
 const username = normalizeUsername(data.username);
 const name = typeof data.name === 'string' ? data.name.trim() : '';
 const title = typeof data.title === 'string' ? data.title.trim() : '';
 if (!usernamePattern.test(username)) throw staffError('Usa de 3 a 40 letras sin tildes, números, puntos, guiones o guiones bajos para el usuario.');
 if (name.length < 2 || name.length > 80 || title.length < 2 || title.length > 100 || /[\p{Cc}]/u.test(name + title)) {
  throw staffError('Revisa el nombre y el cargo de la cuenta.');
 }
 return {username, name, title};
}

function selectedPermissions(list) {
 if (!Array.isArray(list) || !list.length || list.some(item => typeof item !== 'string' || !Object.hasOwn(staffPermissions, item))) {
  throw staffError('Selecciona al menos un permiso válido.');
 }
 const grants = new Set(list);
 if (grants.has('payments')) grants.add('proposals');
 if (grants.has('proposals')) grants.add('requests');
 return [...grants];
}

function keyed(env, purpose, material = '') {
 return createHmac('sha256', env.ADMIN_SESSION_SECRET).update('jeycee-staff:' + purpose + '\0' + material).digest();
}

export function sessionHash(token, env) {
 return keyed(env, 'session', token).toString('hex');
}

function seal(value, env, purpose) {
 const iv = randomBytes(12);
 const cipher = createCipheriv('aes-256-gcm', keyed(env, purpose), iv);
 const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
 return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

function unseal(value, env, purpose) {
 if (typeof value !== 'string' || value.length > 1024) return null;
 try {
  const buffer = Buffer.from(value, 'base64url');
  const cipher = createDecipheriv('aes-256-gcm', keyed(env, purpose), buffer.subarray(0, 12));
  cipher.setAuthTag(buffer.subarray(12, 28));
  return JSON.parse(Buffer.concat([cipher.update(buffer.subarray(28)), cipher.final()]));
 } catch {
  return null;
 }
}

function base32(bytes) {
 let buffer = 0;
 let bits = 0;
 let result = '';
 for (const byte of bytes) {
  buffer = (buffer << 8) | byte;
  bits += 8;
  while (bits >= 5) {
   bits -= 5;
   result += alphabet[(buffer >>> bits) & 31];
  }
 }
 return result;
}

function otp(secret, step) {
 const key = Buffer.alloc(20);
 let buffer = 0;
 let bits = 0;
 let index = 0;
 for (const char of secret) {
  buffer = (buffer << 5) | alphabet.indexOf(char);
  bits += 5;
  if (bits >= 8) {
   bits -= 8;
   key[index++] = (buffer >>> bits) & 255;
  }
 }
 const counter = Buffer.alloc(8);
 counter.writeBigUInt64BE(BigInt(step));
 const digest = createHmac('sha1', key).update(counter).digest();
 const offset = digest.at(-1) & 15;
 return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

function verifiedStep(secret, code, now) {
 if (!secret || typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
 const step = Math.floor(now / stepDuration);
 return [step, step - 1, step + 1].find(candidate => timingSafeEqual(Buffer.from(otp(secret, candidate)), Buffer.from(code))) ?? null;
}

const generatePin = () => String(randomInt(100_000_000)).padStart(8, '0');

async function pinDigest(pin, salt, env) {
 return derive(keyed(env, 'pin', pin), salt, 32);
}

async function newPin(pin, env) {
 const salt = randomBytes(16).toString('hex');
 return salt + '.' + (await pinDigest(pin, salt, env)).toString('hex');
}

async function validPin(pin, stored, env) {
 if (typeof pin !== 'string' || (!ownerPinPattern.test(pin) && !generatedPinPattern.test(pin))) return false;
 const [salt, hash] = (stored || '00000000000000000000000000000000.' + '0'.repeat(64)).split('.');
 return timingSafeEqual(Buffer.from(hash, 'hex'), await pinDigest(pin, salt, env));
}

export async function beginOwnerSetup(db, setupKey, env, legacyToken, now = Date.now()) {
 const keyInput = typeof setupKey === 'string' ? setupKey.trim().toLowerCase() : '';
 const setupHash = uuid.test(keyInput) ? createHash('sha256').update(keyInput).digest('hex') : '';
 if (!setupHash || !await db.verifyStaffSetupKey(setupHash)) {
  throw staffError('La clave de activación es incorrecta o venció. Genera una desde el SQL Editor de Supabase.', 401);
 }
 const key = base32(randomBytes(20));
 return {
  key,
  setup: seal({key, setupHash, forSession: sessionHash(legacyToken, env), expires: now + 15 * 60_000}, env, 'setup')
 };
}

function newSession(env) {
 const token = randomBytes(32).toString('base64url');
 return {token, hash: sessionHash(token, env)};
}

export async function activateOwner(db, data, env, legacyToken, now = Date.now()) {
 const identity = profileFields(data);
 const setup = unseal(data.setup, env, 'setup');
 if (!setup || setup.expires <= now || setup.forSession !== sessionHash(legacyToken, env)) {
  throw staffError('La configuración venció. Inicia la activación de nuevo.');
 }
 // A setup already open before the deploy may still contain its previously issued PIN.
 const legacyPin = data.pin === undefined && data.confirmPin === undefined && setup.pin;
 const pin = legacyPin || data.pin;
 if (!legacyPin) {
  if (typeof pin !== 'string' || !ownerPinPattern.test(pin)) throw staffError('Elige un PIN de exactamente 6 dígitos.');
  if (pin !== data.confirmPin) throw staffError('Los dos PIN deben coincidir.');
 }
 const step = verifiedStep(setup.key, data.code, now);
 if (step === null) throw staffError('El código de la aplicación no coincide.', 401);
 const {token, hash} = newSession(env);
 const profile = await db.createOwner({
  ...identity, id: randomUUID(), pin: await newPin(pin, env),
  twoFactor: seal(setup.key, env, 'authenticator'), step, hash, setupHash: setup.setupHash
 });
 if (profile?.setup_expired) throw staffError('La clave de activación venció. Genera otra en Supabase y empieza de nuevo.', 409);
 if (!profile || profile.conflict) throw staffError('La cuenta del jefe ya está activa o ese usuario está ocupado.', 409);
 return {token, profile};
}

export async function staffLogin(db, data, env, ip, now = Date.now()) {
 const username = normalizeUsername(data.username);
 await db.limit('staff-login-ip', ip, 15, 900);
 await db.limit('staff-login-global', 'all', 150, 900);
 await db.limit('staff-login-account', username, 5, 900);
 const profile = usernamePattern.test(username) ? await db.staffCredential(username) : null;
 const pinMatches = await validPin(data.pin, profile?.pin_hash, env);
 const invalid = () => staffError('Usuario, PIN o código de autenticación incorrecto.', 401);
 if (!pinMatches || !profile || (!profile.owner && !generatedPinPattern.test(data.pin))) throw invalid();
 const step = profile.owner ? verifiedStep(unseal(profile.two_factor, env, 'authenticator'), data.code, now) : null;
 if (profile.owner && step === null) throw invalid();
 const {token, hash} = newSession(env);
 const current = await db.openStaffSession(profile.id, profile.version, hash, step);
 if (!current) throw invalid();
 return {token, profile:current};
}

export async function changeStaff(db, token, action, data, env) {
 const isNew = action === 'staff-create';
 const reset = action === 'staff-pin';
 if (!isNew && (typeof data.id !== 'string' || !uuid.test(data.id) || !Number.isInteger(data.version) || data.version < 1)) {
  throw staffError('Recarga la lista de cuentas.');
 }
 const identity = isNew || action === 'staff-save' ? {
  ...profileFields(data), permissions: selectedPermissions(data.permissions)
 } : {};
 const pin = isNew || reset ? generatePin() : null;
 const changes = {
  ...identity, id: isNew ? randomUUID() : data.id, version: isNew ? 0 : data.version,
  ...(pin !== null ? {pin: await newPin(pin, env)} : {}),
  ...(action === 'staff-toggle' ? {active: data.active === true} : {})
 };
 const result = await db.changeStaff(token, action, changes);
 if (result?.forbidden) throw staffError('Tu cuenta no tiene acceso a esta opción.', 403);
 if (result?.conflict) throw staffError('Ese usuario ya existe o la cuenta cambió. Recarga la lista.', 409);
 if (!result) throw staffError('No encontramos esa cuenta del equipo.', 404);
 return {profile: result, ...(pin !== null ? {pin} : {})};
}
