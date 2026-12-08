import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeAdminHandler} from '../server/admin.js';
import {staffStore} from '../server/managed-store.js';
import {makePortalStore,publicEntry} from '../server/portal-store.js';
import {env,fixture} from './managed-fixture.js';

test('archive and restore keep tracking, reopen on new client replies and respect staff permissions',async()=>{
 const {pg,db,rpc,request,entry}=await fixture();
 try{
  const staffMigration=await readFile(new URL('../database/portal-staff-accounts.sql',import.meta.url),'utf8');
  const setupKey=(await pg.exec(staffMigration)).at(-1).rows[0].clave_de_activacion;
  Object.assign(db,staffStore({rpc,request}));
  db.list=async({archived,archiveAvailable})=>{
   const filter=archiveAvailable?(archived?'where archived_at is not null':'where archived_at is null'):'';
   return {entries:(await pg.query('select * from public.portal_entries '+filter+' order by reference')).rows,hasMore:false};
  };
  const handler=makeAdminHandler({env,store:db});
  const call=async(action,{method='GET',cookie='',body,query={}}={})=>{
   const res={setHeader(name,value){if(name==='Set-Cookie')this.cookie=value.split(';')[0];},status(code){this.code=code;return this;},json(data){this.data=data;}};
   await handler({
    method,query:{action,...query},body,
    headers:{host:'fixture.test',origin:'https://fixture.test','content-type':'application/json',cookie}
   },res);
   return res;
  };
  const post=(action,body,cookie,query)=>call(action,{method:'POST',body,cookie,query});
  const {cookie:legacy}=await post('login',{password:env.ADMIN_PASSWORD});
  const {cookie:owner}=await post('staff-setup-finish',{
   setupKey,password:env.ADMIN_PASSWORD,name:'Dirección de prueba',title:'Gerencia',pin:'074926',confirmPin:'074926'
  },legacy);
  assert.ok(owner);
  const staff=await post('staff-create',{name:'Equipo de agenda',title:'Agenda',permissions:['agenda']},owner);
  const {cookie:agenda}=await post('login',{pin:staff.data.pin});
  const item=await entry({name:'Solicitud para retirar de la bandeja'});
  const originalPublicEntry=publicEntry(await db.find(item.reference));
  const query={reference:item.reference};
  const move=(action,version,cookie=owner)=>post(action,{version},cookie,query);
  const list=(archived=false)=>call('list',{cookie:owner,query:{archived:String(archived)}});
  assert.equal((await list()).data.archiveAvailable,false);
  assert.equal((await list()).data.entries.length,1);
  assert.equal((await move('archive',item.version)).code,503);

  const migration=await readFile(new URL('../database/portal-request-archive.sql',import.meta.url),'utf8');
  await pg.exec(migration);
  await pg.exec(migration);
  assert.equal((await move('archive',item.version,agenda)).code,403);
  assert.equal((await move('archive',item.version,'')).code,401);

  const archived=await move('archive',item.version);
  assert.equal(archived.code,200,JSON.stringify(archived.data));
  assert.ok(archived.data.entry.archived_at);
  assert.deepEqual(publicEntry(await db.find(item.reference)),originalPublicEntry);
  const inbox=await list();
  assert.equal(inbox.data.archiveAvailable,true);
  assert.equal(inbox.data.entries.length,0);
  assert.deepEqual(inbox.data.stats,{orders:0,tickets:0,active:0,waiting:0,archived:1});
  assert.equal((await list(true)).data.entries[0].reference,archived.data.entry.reference);
  const detail=await call('detail',{cookie:owner,query});
  assert.ok(detail.data.messages.some(message=>message.body.includes('Solicitud recibida')));
  assert.equal((await move('restore',item.version)).code,409);

  const restored=await move('restore',archived.data.entry.version);
  assert.equal(restored.code,200,JSON.stringify(restored.data));
  assert.equal(restored.data.entry.archived_at,null);
  assert.equal((await list()).data.stats.active,1);
  assert.equal((await list(true)).data.entries.length,0);

  await move('archive',restored.data.entry.version);
  const messageId=randomUUID();
  await db.clientMessage(item.reference,'Tengo una actualización para el equipo.',messageId);
  assert.equal((await list()).data.entries.length,1);
  assert.ok((await db.messages(item.reference,true)).some(message=>message.author==='client'));
  const reopened=await db.find(item.reference);
  await move('archive',reopened.version);

  await db.clientMessage(item.reference,'Tengo una actualización para el equipo.',messageId);
  assert.equal((await list()).data.entries.length,0);
  assert.equal((await list(true)).data.entries.length,1);
  const history=await call('staff-history',{cookie:owner});
  assert.equal(history.data.events.filter(event=>event.action==='archive').length,3);
  assert.equal(history.data.events.filter(event=>event.action==='restore').length,1);
 }finally{await pg.close();}
});

test('portal storage filters and paginates the archive separately from the inbox',async()=>{
 const calls=[];
 const db=makePortalStore(env,async url=>{
  calls.push(new URL(url));
  return new Response('[]',{headers:{'Content-Type':'application/json'}});
 });
 await db.list({archiveAvailable:true,archived:true,kind:'ticket',search:'proyecto',page:1});
 await db.list({archiveAvailable:true,archived:false});
 await db.list();
 assert.equal(calls[0].searchParams.get('archived_at'),'not.is.null');
 assert.equal(calls[0].searchParams.get('order'),'archived_at.desc,reference.desc');
 assert.equal(calls[0].searchParams.get('offset'),'50');
 assert.equal(calls[0].searchParams.get('kind'),'eq.ticket');
 assert.match(calls[0].searchParams.get('or'),/proyecto/);
 assert.equal(calls[1].searchParams.get('archived_at'),'is.null');
 assert.equal(calls[1].searchParams.get('order'),'updated_at.desc,reference.desc');
 assert.ok(!calls[2].searchParams.has('archived_at'));
 assert.doesNotMatch(calls[2].searchParams.get('select'),/archived_at/);
});
