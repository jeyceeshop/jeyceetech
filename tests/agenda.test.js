import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fixture,env} from './managed-fixture.js';
import {makeAdminHandler} from '../server/admin.js';
import {sessionValue} from '../server/admin-auth.js';
import {agendaRange} from '../src/agenda-data.js';

test('the agenda uses Monday weeks and real month boundaries',()=>{
 assert.deepEqual(agendaRange('week','2026-12-06'),{from:'2026-11-30',to:'2026-12-06'});
 assert.deepEqual(agendaRange('month','2028-02-08'),{from:'2028-02-01',to:'2028-02-29'});
 assert.deepEqual(agendaRange('mine','2026-12-08','2026-12-20'),{from:'2026-12-20',to:'2027-01-19'});
});

test('staff can manage versioned tasks independently of ticket dates in the private agenda',async()=>{
 const {pg,db,entry}=await fixture();
 try{
  const migration=await readFile(new URL('../database/portal-agenda.sql',import.meta.url),'utf8');
  await pg.exec(migration);
  const ticket=await entry({kind:'ticket'});
  await pg.query("update public.portal_entries set due_date='2026-12-08',assignee='Ana' where reference=$1",[ticket.reference]);
  const quoteId=randomUUID();
  await pg.query(`insert into public.portal_quotes
   (id,entry_reference,number,document,expires_at,staff_name,staff_role,content_hash,client_name)
   values($1,$2,'COT-0001','{}',now(),'Ana','Comercial','hash','Cliente')`,[quoteId,ticket.reference]);
  const handler=makeAdminHandler({env,store:db});
  const token=sessionValue(env);
  async function call(action,{method='GET',data,query={},auth=true}={}){
   const result={headers:{},setHeader(key,value){this.headers[key]=value;},status(code){this.code=code;return this;},json(body){this.body=body;}};
   await handler({method,body:data,query:{action,...query},headers:{
    host:'jeycee.test',origin:'https://jeycee.test','content-type':'application/json',...(auth?{cookie:'jeycee_admin='+token}:{})
   }},result);
   return result;
  }
  const range={from:'2026-12-07',to:'2026-12-13'};
  assert.equal((await call('agenda',{query:range,auth:false})).code,401);
  assert.equal((await call('agenda',{query:{from:'2026-02-30',to:'2026-03-07'}})).code,400);
  const task={
   id:randomUUID(),version:0,title:'Revisar propuesta',description:'Preparar el resumen.',
   assignee:'Ana',kind:'follow_up',priority:'high',status:'pending',due_date:'2026-12-07',due_time:'09:30',tags:['Comercial','comercial','Soporte'],link:'COT-0001'
  };
  const save=data=>call('task-save',{method:'POST',data});
  assert.equal((await call('task-save',{method:'POST',data:task,auth:false})).code,401);
  assert.equal((await save({...task,link:'COT-9999'})).code,404);
  const created=await save(task);
  assert.equal(created.code,200);
  assert.equal(created.body.task.entry_reference,'JC-0001');
  assert.equal(created.body.task.quote_number,'COT-0001');
  assert.equal(created.body.task.version,1);
  assert.equal(created.body.task.tags.length,2);
  assert.deepEqual((await save(task)).body.task,created.body.task);
  const revised={...task,version:1,status:'in_progress'};
  assert.equal((await save(revised)).body.task.version,2);
  assert.equal((await save(revised)).body.task.version,2);
  assert.equal((await save({...revised,title:'Edición simultánea'})).code,409);
  await pg.exec(migration);
  const {items:agenda,assignees}=(await call('agenda',{query:range})).body;
  assert.equal(agenda.length,2);
  assert.deepEqual(assignees,[]);
  assert.ok(agenda.some(item=>item.source==='request'&&item.kind==='ticket'&&!item.quick_actions));
  const scheduled=agenda.find(item=>item.source==='task');
  assert.equal(scheduled.status,'in_progress');
  assert.equal(scheduled.quick_actions,true);
  assert.ok(!JSON.stringify(agenda).includes('cliente@example.test'));
  const mine={from:'2026-12-08',to:'2026-12-13',assignee:'ana',overdue:'true'};
  assert.equal((await call('agenda',{query:mine})).body.items.length,2);
  assert.deepEqual((await call('agenda',{query:{...mine,assignee:'Otro'}})).body.items,[]);
  const action=(data,auth=true)=>call('task-action',{method:'POST',data:{id:task.id,...data},auth});
  assert.equal((await action({version:2,operation:'delete'},false)).code,401);
  assert.equal((await action({version:0,operation:'delete'})).code,400);
  assert.equal((await action({version:2,operation:'status',status:'unsupported'})).code,400);
  const result=await action({version:2,operation:'status',status:'completed'});
  assert.equal(result.code,200);
  const {task:completed}=result.body;
  assert.deepEqual(completed,{
   ...scheduled,status:'completed',version:3,updated_at:completed.updated_at
  });
  assert.equal((await call('agenda',{query:mine})).body.items.length,1);
  assert.equal((await action({version:2,operation:'delete'})).code,409);
  const reopened=await action({version:3,operation:'status',status:'pending'});
  assert.equal(reopened.body.task.status,'pending');
  assert.equal((await call('agenda',{query:mine})).body.items.length,2);
  assert.equal((await action({version:4,operation:'status',status:'in_progress'})).body.task.status,'in_progress');
  assert.equal((await action({version:5,operation:'delete'})).code,200);
  assert.equal((await action({version:5,operation:'delete'})).code,404);
  assert.equal((await call('agenda',{query:range})).body.items[0].source,'request');
  assert.equal((await db.quotes(ticket.reference))[0].number,'COT-0001');
  for(const role of ['anon','authenticated']){
   await pg.exec('set role '+role);
   await assert.rejects(pg.query('select * from public.portal_tasks'));
   await assert.rejects(pg.query("select public.portal_agenda('2026-12-07','2026-12-13','',false)"));
   await pg.exec('reset role');
  }
 }finally{await pg.close();}
});
