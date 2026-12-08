import {createHash,createHmac,randomBytes,randomInt,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {staffPermissions} from '../src/staff-permissions.js';

const derive = promisify(scrypt);
const pinPattern = /^\d{6}$/;
const legacyPinPattern = /^\d{8}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const commonPins = new Set(['000001','000007','100000','101010','112233','121212','123123','123321','159753','258025','654321']);

export function staffError(message, status = 400) {
 return Object.assign(Error(message), {status});
}

function predictablePin(pin) {
 return /^(\d)\1{5}$/.test(pin) || '0123456789012345'.includes(pin) || '9876543210987654'.includes(pin) || commonPins.has(pin);
}

function validateChosenPin(pin, confirmation) {
 if (typeof pin !== 'string' || !pinPattern.test(pin)) throw staffError('Elige un PIN de exactamente 6 dígitos.');
 if (pin !== confirmation) throw staffError('Los dos PIN deben coincidir.');
 if (predictablePin(pin)) throw staffError('Elige un PIN menos predecible. Evita números repetidos y secuencias.');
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
 const candidates = await db.legacyPins(includeInactive);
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
 validateChosenPin(pin,confirmPin);
 const key = typeof data.setupKey === 'string' ? data.setupKey.trim().toLowerCase() : '';
 const invalidKey = () => staffError('La clave de activación es incorrecta o venció. Genera una desde el SQL Editor de Supabase.', 401);
 if (!uuid.test(key)) throw invalidKey();

 // Supabase valida y consume la clave en la misma transacción que crea la cuenta.
 const setupHash = createHash('sha256').update(key).digest('hex');
 const {token, hash} = newSession(env);
 const profile = await db.createOwner({...identity, id: randomUUID(), ...await newCredential(pin,env), hash, setupHash});
 if (profile?.setup_expired) throw invalidKey();
 if (profile?.pin_conflict) throw staffError('Ese PIN ya está reservado. Elige otro.', 409);
 if (!profile || profile.conflict) throw staffError('La cuenta del jefe ya está activa.', 409);
 return {token, profile};
}

export async function staffLogin(db, data, env, ip) {
 const {pin} = data;
 const longPin = typeof pin === 'string' && legacyPinPattern.test(pin);
 const group = longPin ? 'long' : 'short';
 await db.limit('staff-pin-' + group + '-ip', ip, longPin ? 20 : 10, 900);
 const invalid = () => staffError('PIN incorrecto o cuenta desactivada.', 401);
 if (typeof pin !== 'string' || (!longPin && !pinPattern.test(pin))) throw invalid();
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

 const assignsPin=isNew||reset;
 const {pin:chosenPin='',confirmPin=''}=data;
 const custom=assignsPin&&(chosenPin!==''||confirmPin!=='');
 if(custom)validateChosenPin(chosenPin,confirmPin);

 for (let attempt = 0; attempt < 5; attempt++) {
  const pin=assignsPin?(custom?chosenPin:String(randomInt(1_000_000)).padStart(6,'0')):null;
  if(pin&&!custom&&predictablePin(pin))continue;
  const legacyConflict=pin&&(await legacyMatches(db,pin,env,true)).length>0;
  const credential=pin&&!legacyConflict?await newCredential(pin,env):{};
  const result=legacyConflict?{pin_conflict:true}:await db.changeStaff(token,action,{...changes,...credential});
  if(result?.pin_conflict){
   if(custom)throw staffError('Ese PIN ya está asignado. Elige otro.',409);
   continue;
  }
  if (result?.forbidden) throw staffError('Tu cuenta no tiene acceso a esta opción.', 403);
  if (result?.conflict) throw staffError('La cuenta cambió. Recarga la lista.', 409);
  if (!result) throw staffError('No encontramos esa cuenta del equipo.', 404);
  return {profile: result, ...(pin ? {pin} : {})};
 }
 throw staffError('No pudimos asignar un PIN único. Vuelve a intentarlo.', 409);
}
