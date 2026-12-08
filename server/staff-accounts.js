import {createHash,createHmac,randomBytes,randomInt,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {staffPermissions} from '../src/staff-permissions.js';

const derive = promisify(scrypt);
const ownerPinPattern = /^\d{6}$/;
const generatedPinPattern = /^\d{8}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const commonOwnerPins = new Set(['000001','000007','100000','101010','112233','121212','123123','123321','159753','258025','654321']);

export function staffError(message, status = 400) {
 return Object.assign(Error(message), {status});
}

function profileFields(data) {
 const name = typeof data.name === 'string' ? data.name.trim() : '';
 const title = typeof data.title === 'string' ? data.title.trim() : '';
 if (name.length < 2 || name.length > 80 || title.length < 2 || title.length > 100 || /[\p{Cc}]/u.test(name + title)) {
  throw staffError('Revisa el nombre y el cargo o departamento de la cuenta.');
 }
 return {name, title};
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

function keyed(env, purpose, material) {
 return createHmac('sha256', env.ADMIN_SESSION_SECRET).update('jeycee-staff:' + purpose + '\0' + material).digest();
}

export function sessionHash(token, env) {
 return keyed(env, 'session', token).toString('hex');
}

function pinLookup(pin, env) {
 return keyed(env, 'pin-lookup', pin).toString('hex');
}

function pinDigest(pin, salt, env) {
 return derive(keyed(env, 'pin', pin), salt, 32);
}

async function newCredential(pin, env) {
 const salt = randomBytes(16).toString('hex');
 const digest = await pinDigest(pin, salt, env);
 return {pin: salt + '.' + digest.toString('hex'), lookup: pinLookup(pin, env)};
}

async function validPin(pin, stored, env) {
 const [salt, hash] = stored.split('.');
 return timingSafeEqual(Buffer.from(hash, 'hex'), await pinDigest(pin, salt, env));
}

async function legacyMatches(db, pin, env, includeInactive = false) {
 const candidates = await db.legacyPins(pin.length === 6, includeInactive);
 const matches = [];
 for (const candidate of candidates) {
  if (await validPin(pin, candidate.pin_hash, env)) matches.push(candidate);
 }
 return matches;
}

function newSession(env) {
 const token = randomBytes(32).toString('base64url');
 return {token, hash: sessionHash(token, env)};
}

export async function activateOwner(db, data, env) {
 const identity = profileFields(data);
 const {pin,confirmPin} = data;
 if (typeof pin !== 'string' || !ownerPinPattern.test(pin)) throw staffError('Elige un PIN de exactamente 6 dígitos.');
 if (pin !== confirmPin) throw staffError('Los dos PIN deben coincidir.');
 const weak = /^(\d)\1{5}$/.test(pin) || '0123456789012345'.includes(pin) || '9876543210987654'.includes(pin);
 if (weak || commonOwnerPins.has(pin)) throw staffError('Elige un PIN menos predecible. Evita números repetidos y secuencias.');
 const key = typeof data.setupKey === 'string' ? data.setupKey.trim().toLowerCase() : '';
 const setupHash = uuid.test(key) ? createHash('sha256').update(key).digest('hex') : '';
 if (!setupHash || !await db.verifyStaffSetupKey(setupHash)) {
  throw staffError('La clave de activación es incorrecta o venció. Genera una desde el SQL Editor de Supabase.', 401);
 }
 if ((await legacyMatches(db,pin,env,true)).length) throw staffError('Ese PIN ya está reservado. Elige otro.', 409);

 const {token, hash} = newSession(env);
 const profile = await db.createOwner({...identity, id: randomUUID(), ...await newCredential(pin,env), hash, setupHash});
 if (profile?.setup_expired) throw staffError('La clave de activación venció. Genera otra en Supabase y vuelve a intentarlo.', 409);
 if (profile?.pin_conflict) throw staffError('Ese PIN ya está reservado. Elige otro.', 409);
 if (!profile || profile.conflict) throw staffError('La cuenta del jefe ya está activa.', 409);
 return {token, profile};
}

export async function staffLogin(db, data, env, ip) {
 const {pin} = data;
 const longPin = typeof pin === 'string' && generatedPinPattern.test(pin);
 const group = longPin ? 'long' : 'short';
 await db.limit('staff-pin-' + group + '-ip', ip, longPin ? 20 : 5, 900);
 const invalid = () => staffError('PIN incorrecto o cuenta desactivada.', 401);
 if (typeof pin !== 'string' || (!longPin && !ownerPinPattern.test(pin))) throw invalid();
 await db.limit('staff-pin-global', group, longPin ? 100 : 15, 900);

 const lookup = pinLookup(pin, env);
 let account = await db.staffPinCredential(lookup);
 if (account) {
  if (!await validPin(pin, account.pin_hash, env)) throw invalid();
 } else {
  const matches = await legacyMatches(db,pin,env);
  if (matches.length !== 1) throw invalid();
  [account] = matches;
 }

 const {token, hash} = newSession(env);
 const profile = await db.openStaffSession(account.id, account.version, hash, lookup);
 if (!profile) throw invalid();
 return {token, profile};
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
 const changes = {
  ...identity, id: isNew ? randomUUID() : data.id, version: isNew ? 0 : data.version,
  ...(action === 'staff-toggle' ? {active: data.active === true} : {})
 };

 for (let attempt = 0; attempt < 5; attempt++) {
  const pin = isNew || reset ? String(randomInt(100_000_000)).padStart(8,'0') : null;
  if (pin && (await legacyMatches(db,pin,env,true)).length) continue;
  const credential = pin ? await newCredential(pin,env) : {};
  const result = await db.changeStaff(token, action, {...changes,...credential});
  if (result?.pin_conflict) continue;
  if (result?.forbidden) throw staffError('Tu cuenta no tiene acceso a esta opción.', 403);
  if (result?.conflict) throw staffError('La cuenta cambió. Recarga la lista.', 409);
  if (!result) throw staffError('No encontramos esa cuenta del equipo.', 404);
  return {profile: result, ...(pin ? {pin} : {})};
 }
 throw staffError('No pudimos asignar un PIN único. Vuelve a intentarlo.', 409);
}
