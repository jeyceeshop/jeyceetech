import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID,scryptSync} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeAdminHandler} from '../server/admin.js';
import {staffStore} from '../server/managed-store.js';
import {sessionHash} from '../server/staff-accounts.js';
import {env,fixture} from './managed-fixture.js';
import {panamaDate} from '../src/proposals.js';

test('individual portal accounts enforce identity, permissions, audit and session revocation',async t=>{
 const {pg,db,rpc,request,entry}=await fixture();
 try{
  await pg.exec(await readFile(new URL('../database/portal-agenda.sql',import.meta.url),'utf8'));
  const migration=await readFile(new URL('../database/portal-staff-accounts.sql',import.meta.url),'utf8');
  await pg.exec(migration);
  const [{rows:[{clave_de_activacion:setupKey}]}]= (await pg.exec(migration)).slice(-1);
  await pg.exec(await readFile(new URL('../database/portal-staff-activation-fix.sql',import.meta.url),'utf8'));
  Object.assign(db,staffStore({rpc,request}));
  const handler=makeAdminHandler({env,store:db,notifier:async()=> 'not_requested'});
  const call=async(action,{method='GET',cookie='',body,query={},ip='203.0.113.2'}={})=>{
   const headers={host:'fixture.test',origin:'https://fixture.test','content-type':'application/json',cookie,'x-forwarded-for':ip};
   const response={setHeader(name,value){if(name==='Set-Cookie')this.cookie=value.split(';')[0];},status(code){this.code=code;return this;},json(data){this.data=data;}};
   await handler({method,query:{action,...query},headers,body},response);
   return response;
  };
  const post=(action,body,cookie,ip)=>call(action,{method:'POST',body,cookie,ip});
  assert.equal((await call('session')).data.mode,'legacy');
  const {cookie:legacy}=await post('login',{password:env.ADMIN_PASSWORD});
  assert.ok(legacy);
  const ownerPin='074926';
  const ownerSetup={name:'Dirección Jey Cee',title:'Gerencia general',password:env.ADMIN_PASSWORD,setupKey};
  assert.equal((await post('staff-setup-finish',{...ownerSetup,pin:ownerPin,confirmPin:ownerPin,password:'incorrecta'},legacy)).code,401);
  assert.equal((await post('staff-setup-finish',{...ownerSetup,pin:ownerPin,confirmPin:ownerPin,setupKey:''},legacy)).code,401);
  for(const invalidPin of ['12345','12345678','12A456']){
   const rejected=await post('staff-setup-finish',{...ownerSetup,pin:invalidPin,confirmPin:invalidPin},legacy);
   assert.equal(rejected.code,400);
   assert.match(rejected.data.error,/6 dígitos/);
  }
  assert.equal((await post('staff-setup-finish',{...ownerSetup,pin:ownerPin,confirmPin:'975420'},legacy)).code,400);
  assert.equal((await post('staff-setup-finish',{...ownerSetup,pin:'123456',confirmPin:'123456'},legacy)).code,400);
  const createOwner=db.createOwner;
  db.createOwner=async()=>{throw Object.assign(Error('fixture database details'),{
   status:503,storageOperation:'portal_staff_bootstrap',storageCode:'23514'
  });};
  const logs=t.mock.method(console,'error',()=>{});
  const failed=await post('staff-setup-finish',{...ownerSetup,pin:ownerPin,confirmPin:ownerPin},legacy,'203.0.113.8');
  logs.mock.restore();
  db.createOwner=createOwner;
  assert.equal(failed.code,503);
  assert.match(failed.data.reference,/^GUARDADO-23514-[A-F0-9]{8}$/);
  assert.ok(!JSON.stringify(failed.data).includes('fixture database details'));
  assert.equal((await call('session',{cookie:legacy})).data.mode,'legacy');
  const setupHash=createHash('sha256').update(setupKey).digest('hex');
  await pg.exec(`
   create function public.fixture_activation_failure() returns trigger language plpgsql as $$
   begin
    perform (select value from (values (1),(2)) as fixture(value));
    return new;
   end $$;
   create trigger fixture_activation_failure before insert on public.portal_staff_sessions
    for each row execute function public.fixture_activation_failure();
  `);
  await assert.rejects(rpc('portal_staff_bootstrap',{p_owner:{
   id:randomUUID(),name:'Prueba',title:'Dirección',pin:'a'.repeat(32)+'.'+'b'.repeat(64),
   lookup:'c'.repeat(64),hash:'d'.repeat(64),setupHash
  }}),error=>error.code==='21000'&&error.detail==='staff-activation:sesion');
  assert.deepEqual(await db.staffAccess(null),{pin_only:true,configured:false,profile:null});
  assert.equal((await pg.query('select public.portal_staff_verify_setup_key($1) as valid',[setupHash])).rows[0].valid,true);
  await pg.exec('drop trigger fixture_activation_failure on public.portal_staff_sessions;');
  const activated=await post('staff-setup-finish',{...ownerSetup,pin:ownerPin,confirmPin:ownerPin},legacy);
  assert.equal(activated.code,200,JSON.stringify(activated.data));
  const owner=activated.cookie;
  assert.equal(activated.data.profile.owner,true);
  assert.equal((await call('session',{cookie:legacy})).code,401);
  assert.equal((await post('login',{password:env.ADMIN_PASSWORD})).code,401);
  assert.equal((await post('login',{pin:ownerPin})).code,200);

  const staffData={name:'Agente de prueba',title:'Asesora comercial',permissions:['agenda','proposals']};
  const staffPin='056274';
  const staffCredential={pin:staffPin,confirmPin:staffPin};
  assert.equal((await post('staff-create',{...staffData,pin:staffPin,confirmPin:'067234'},owner)).code,400);
  assert.equal((await post('staff-create',{...staffData,pin:'04812736',confirmPin:'04812736'},owner)).code,400);
  assert.equal((await post('staff-create',{...staffData,pin:'123456',confirmPin:'123456'},owner)).code,400);
  assert.equal((await post('staff-create',{...staffData,pin:ownerPin,confirmPin:ownerPin},owner)).code,409);
  const newStaff=await post('staff-create',{...staffData,...staffCredential},owner);
  assert.equal(newStaff.code,200,JSON.stringify(newStaff.data));
  assert.equal(newStaff.data.pin,staffPin);
  const automatic=await post('staff-create',{...staffData,name:'Soporte de prueba',pin:'',confirmPin:''},owner);
  assert.equal(automatic.code,200,JSON.stringify(automatic.data));
  assert.match(automatic.data.pin,/^\d{6}$/);
  assert.notEqual(automatic.data.pin,staffPin);
  const person=newStaff.data.profile;
  const directory=await call('staff-directory',{cookie:owner});
  assert.deepEqual(directory.data.accounts[1],person);
  assert.ok(!JSON.stringify(directory.data).includes('pin_hash'));
  assert.ok(!JSON.stringify(directory.data).includes('pin_lookup'));
  assert.ok(!JSON.stringify(directory.data).includes('username'));

  // An account created on the previous schema keeps its current PIN and receives a lookup on first use.
  await pg.query('update public.portal_staff set pin_lookup=null where id=$1',[person.id]);
  assert.equal((await post('staff-create',{...staffData,...staffCredential},owner)).code,409);
  await pg.exec(migration);
  const oldPin='04812736';
  const salt='a'.repeat(32);
  const secret=createHmac('sha256',env.ADMIN_SESSION_SECRET).update('jeycee-staff:pin\0'+oldPin).digest();
  const savedHash=salt+'.'+scryptSync(secret,salt,32).toString('hex');
  await pg.query('update public.portal_staff set pin_hash=$1,pin_lookup=null where id=$2',[savedHash,automatic.data.profile.id]);
  let loginAttempt=0;
  const signIn=pin=>post('login',{pin},'', '198.51.100.'+(++loginAttempt));
  assert.equal((await signIn(oldPin)).data.profile.id,automatic.data.profile.id);
  const {cookie:commercial}=await signIn(staffPin);
  assert.ok(commercial);
  const stored=await pg.query('select pin_lookup,pin_hash from public.portal_staff where id=$1',[person.id]);
  assert.match(stored.rows[0].pin_lookup,/^[a-f0-9]{64}$/);
  const ownerHash=sessionHash(owner.split('=')[1],env);
  const credential={pin:stored.rows[0].pin_hash,lookup:stored.rows[0].pin_lookup};
  assert.deepEqual(await db.changeStaff(ownerHash,'staff-create',{
   id:randomUUID(),name:'Otra cuenta',title:'Soporte',permissions:['requests'],...credential
  }),{pin_conflict:true});
  assert.deepEqual(await db.changeStaff(ownerHash,'staff-pin',{id:person.id,version:person.version,...credential}),{pin_conflict:true});
  assert.equal((await call('session',{cookie:commercial})).data.profile.title,'Asesora comercial');
  for(const action of ['staff-directory','staff-history','content']){
   assert.equal((await call(action,{cookie:commercial})).code,403);
  }
  assert.equal((await call('list',{cookie:commercial})).code,200);
  const item=await entry();
  const query={reference:item.reference};
  const send=await call('reply',{method:'POST',cookie:commercial,query,body:{
   version:item.version,message:'Respuesta firmada',staffName:'Nombre falsificado',staffRole:'Gerencia'
  }});
  assert.equal(send.code,200,JSON.stringify(send.data));
  const note=await call('note',{method:'POST',cookie:commercial,query,body:{version:send.data.entry.version,message:'Nota firmada'}});
  assert.equal(note.code,200);
  const messages=(await db.messages(item.reference)).filter(message=>message.author==='staff');
  assert.deepEqual(messages.map(message=>[message.staff_name,message.staff_role]),[[person.name,person.title],[person.name,person.title]]);
  assert.equal((await call('quote-confirm-payment',{method:'POST',query,cookie:commercial,body:{}})).code,403);
  assert.equal((await call('quotes',{query,cookie:commercial})).code,200);
  const draft=await call('quote-save',{method:'POST',query,cookie:commercial,body:{
   id:randomUUID(),version:0,staffName:'Nombre falsificado',staffRole:'Gerencia',
   document:{
    title:'Propuesta comercial',summary:'Diseño para el cliente',items:[{description:'Diseño de cinco páginas',quantity:1,unitPriceCents:25000}],
    taxBasisPoints:0,deliveryTime:'Cinco días hábiles',validUntil:panamaDate(new Date(Date.now()+86400000*5)),terms:'Entrega según alcance aprobado.'
   }
  }});
  assert.equal(draft.code,200,JSON.stringify(draft.data));
  const quote=await call('quote-send',{method:'POST',query,cookie:commercial,body:{id:draft.data.quote.id,version:draft.data.quote.version}});
  assert.equal(quote.code,200,JSON.stringify(quote.data));
  assert.equal(quote.data.quote.staff_name,person.name);

  const angeline=await post('staff-create',{name:'Angeline de prueba',title:'Comercial',permissions:['requests']},owner);
  assert.equal(angeline.code,200);
  const dates={from:'2026-12-07',to:'2026-12-13'};
  const agenda=await call('agenda',{cookie:commercial,query:dates});
  assert.equal(agenda.code,200);
  assert.deepEqual(agenda.data.items,[]);
  assert.ok(agenda.data.assignees.includes(angeline.data.profile.name));
  assert.ok(agenda.data.assignees.every(name=>typeof name==='string'));

  const task=await post('task-save',{
   id:randomUUID(),version:0,title:'Seguimiento comercial',description:'',assignee:angeline.data.profile.name,
   kind:'task',priority:'normal',status:'pending',due_date:'2026-12-08',tags:['comercial']
  },commercial);
  assert.equal(task.code,200,JSON.stringify(task.data));
  assert.equal(task.data.task.assignee,angeline.data.profile.name);
  const history=await call('staff-history',{cookie:owner});
  assert.ok(history.data.events.some(event=>event.actor_name===person.name&&event.action==='task-save'));
  assert.ok(history.data.events.some(event=>event.actor_name===person.name&&event.action==='reply'));
  assert.ok(history.data.events.some(event=>event.actor_name===person.name&&event.action==='quote-send'));

  const edited=await post('staff-save',{...person,permissions:['agenda']},owner);
  assert.equal(edited.code,200);
  assert.equal((await call('list',{cookie:commercial})).code,403);
  assert.equal((await call('agenda',{cookie:commercial,query:{from:'2026-12-07',to:'2026-12-13'}})).code,200);
  const {id,version}=task.data.task;
  const complete=await post('task-action',{id,version,operation:'status',status:'completed'},commercial);
  assert.equal(complete.code,200);
  assert.equal(complete.data.task.status,'completed');
  const deleted=await post('task-action',{id,version:complete.data.task.version,operation:'delete'},commercial);
  assert.equal(deleted.code,200);
  const replacement='096472';
  const resetData={id:person.id,version:edited.data.profile.version};
  assert.equal((await post('staff-pin',{...resetData,...staffCredential},owner)).code,409);
  assert.equal((await call('session',{cookie:commercial})).code,200);
  const reset=await post('staff-pin',{...resetData,pin:replacement,confirmPin:replacement},owner);
  assert.equal(reset.code,200);
  assert.equal(reset.data.pin,replacement);
  assert.equal((await call('session',{cookie:commercial})).code,401);
  assert.equal((await signIn(newStaff.data.pin)).code,401);
  const reopened=await signIn(reset.data.pin);
  assert.equal(reopened.code,200);
  assert.equal((await post('logout',{},reopened.cookie)).code,200);
  assert.equal((await call('session',{cookie:reopened.cookie})).code,401);
  const concurrent=await signIn(reset.data.pin);
  assert.equal(concurrent.code,200);
  const disabled=await post('staff-toggle',{id:person.id,version:reset.data.profile.version,active:false},owner);
  assert.equal(disabled.code,200);
  assert.equal((await call('session',{cookie:concurrent.cookie})).code,401);
  assert.equal((await signIn(reset.data.pin)).code,401);
  const activeAssignees=(await call('agenda',{cookie:owner,query:dates})).data.assignees;
  assert.ok(!activeAssignees.includes(person.name));
  assert.ok(activeAssignees.includes(angeline.data.profile.name));
  for(let attempt=0;attempt<10;attempt++)assert.equal((await post('login',{pin:'89417'},'','203.0.113.9')).code,401);
  assert.equal((await post('login',{pin:'89417'},'','203.0.113.9')).code,429);

  await pg.exec('set role anon');
  await assert.rejects(pg.query('select * from public.portal_staff'),/permission denied/);
  await assert.rejects(pg.query("select public.portal_staff_pin_credential('0')"),/permission denied/);
  await assert.rejects(pg.query("select public.portal_staff_create_setup_key()"),/permission denied/);
  await pg.exec('reset role');
 }finally{await pg.close();}
});
