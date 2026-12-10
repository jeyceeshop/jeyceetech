import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeAdminHandler} from '../server/admin.js';
import {staffStore} from '../server/managed-store.js';
import {fixture,env} from './managed-fixture.js';

test('only the owner can read and save private ratings for completed tasks',async()=>{
 const {pg,db,rpc,request}=await fixture();
 try{
  for(const file of ['portal-staff-accounts.sql','portal-agenda.sql','portal-task-ratings.sql','portal-task-ratings.sql']){
   await pg.exec(await readFile(new URL('../database/'+file,import.meta.url),'utf8'));
  }
  Object.assign(db,staffStore({rpc,request}));
  const setupKey=(await pg.query('select public.portal_staff_create_setup_key() as key')).rows[0].key;
  const handler=makeAdminHandler({env,store:db});
  async function call(action,cookie='',body,query={}){
   const result={setHeader(name,value){if(name==='Set-Cookie')this.cookie=value.split(';')[0];},
    status(code){this.code=code;return this;},json(data){this.data=data;}};
   await handler({method:body?'POST':'GET',body,query:{action,...query},headers:{
    host:'fixture.test',origin:'https://fixture.test','content-type':'application/json',cookie
   }},result);
   return result;
  }
  const password=env.ADMIN_PASSWORD;
  const {cookie:legacy}=await call('login','',{password});
  const ownerLogin=await call('staff-setup-finish',legacy,{
   setupKey,password,name:'Dirección de prueba',title:'Gerencia',pin:'074926',confirmPin:'074926'
  });
  assert.equal(ownerLogin.code,200,JSON.stringify(ownerLogin.data));
  const owner=ownerLogin.cookie;
  assert.equal((await call('staff-create',owner,{
   name:'Ana de prueba',title:'Diseño',permissions:['agenda'],pin:'064912',confirmPin:'064912'
  })).code,200);
  const {cookie:designer}=await call('login','',{pin:'064912'});
  assert.ok(designer);
  const id=randomUUID(),day='2026-12-09';
  const task={id,version:0,title:'Entregar las referencias',description:'',assignee:'Ana de prueba',
   kind:'task',priority:'normal',status:'pending',due_date:day,tags:[]};
  const rate=(cookie,options)=>call('task-rating',cookie,{id,taskVersion:2,version:0,stars:5,...options});
  const setStatus=(version,status)=>call('task-action',designer,{id,version,operation:'status',status});
  const view=async cookie=>(await call('agenda',cookie,undefined,{from:day,to:day})).data.items[0];
  assert.equal((await call('task-save',designer,task)).code,200);
  assert.equal((await rate(owner,{taskVersion:1})).code,409);
  assert.equal((await setStatus(1,'completed')).code,200);
  assert.equal((await rate('',{})).code,401);
  assert.equal((await rate(designer,{})).code,403);
  for(const stars of [0,6,2.5,'4',null])assert.equal((await rate(owner,{stars})).code,400);

  assert.deepEqual((await rate(owner,{})).data.rating,{task_id:id,stars:5,version:1});
  assert.equal((await rate(owner,{})).data.rating.version,1);
  assert.equal((await rate(owner,{stars:2})).code,409);
  assert.equal((await rate(owner,{stars:4,version:1})).data.rating.version,2);
  assert.equal((await view(owner)).rating.stars,4);
  assert.equal((await view(designer)).rating,undefined);
  const history=(await call('staff-history',owner)).data.events.filter(event=>event.action==='task-rating');
  assert.deepEqual(history.map(event=>event.target),['Entregar las referencias · 4/5','Entregar las referencias · 5/5']);

  assert.equal((await setStatus(2,'pending')).code,200);
  assert.equal((await view(owner)).rating,undefined);
  assert.equal((await rate(owner,{taskVersion:3,version:2})).code,409);
  assert.equal((await setStatus(3,'completed')).code,200);
  assert.equal((await view(owner)).rating.stars,4);
  assert.equal((await rate(owner,{version:2,stars:1})).code,409);
  assert.equal((await rate(owner,{taskVersion:4,version:2,stars:1})).data.rating.stars,1);

  for(const role of ['anon','authenticated']){
   await pg.exec('set role '+role);
   await assert.rejects(pg.query('select * from public.portal_task_ratings'));
   await assert.rejects(pg.query("select public.portal_set_task_rating('fixture',$1,4,3,5)",[id]));
   await pg.exec('reset role');
  }
  assert.equal((await call('task-action',owner,{id,version:4,operation:'delete'})).code,200);
  assert.equal((await rate(owner,{taskVersion:4,version:3})).code,404);
  assert.equal((await pg.query('select * from public.portal_task_ratings')).rows.length,0);
 }finally{await pg.close();}
});
