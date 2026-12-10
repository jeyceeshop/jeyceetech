import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeAdminHandler} from '../server/admin.js';
import {staffStore} from '../server/managed-store.js';
import {panamaDate} from '../src/proposals.js';
import {fixture,env} from './managed-fixture.js';

test('task earnings follow completion and payment dates, survive deletion, and are private to the beneficiary and owner',async()=>{
 const {pg,db,rpc,request}=await fixture();
 try{
  for(const file of ['portal-staff-accounts.sql','portal-agenda.sql']){
   await pg.exec(await readFile(new URL('../database/'+file,import.meta.url),'utf8'));
  }
  const existingId=randomUUID();
  await db.saveTask(existingId,0,{title:'Tarea anterior',description:'',assignee:'Comercial',kind:'task',
   priority:'normal',status:'completed',due_date:'2025-01-05',tags:[]});
  await pg.query("update public.portal_tasks set updated_at='2025-01-06T12:00:00Z' where id=$1",[existingId]);
  const migration=await readFile(new URL('../database/portal-finances.sql',import.meta.url),'utf8');
  await pg.exec(migration);
  await pg.exec(migration);
  const existing=(await pg.query('select earned_on::text,amount_cents from public.portal_task_compensation where task_id=$1',[existingId])).rows;
  assert.deepEqual(existing,[{earned_on:'2025-01-06',amount_cents:null}]);
  const setupKey=(await pg.query('select public.portal_staff_create_setup_key() as key')).rows[0].key;
  Object.assign(db,staffStore({rpc,request}));
  const handler=makeAdminHandler({env,store:db});
  async function call(action,{body,cookie='',query={},ip='203.0.113.4'}={}){
   const res={setHeader(name,value){if(name==='Set-Cookie')this.cookie=value.split(';')[0];},status(code){this.code=code;return this;},json(data){this.data=data;}};
   await handler({method:body?'POST':'GET',body,query:{action,...query},headers:{
    host:'fixture.test',origin:'https://fixture.test','content-type':'application/json',cookie,'x-forwarded-for':ip
   }},res);
   return res;
  }
  const post=(action,body,cookie)=>call(action,{body,cookie});
  const {cookie:legacy}=await post('login',{password:env.ADMIN_PASSWORD});
  const ownerSession=await post('staff-setup-finish',{
   setupKey,password:env.ADMIN_PASSWORD,name:'Dirección de prueba',title:'Gerencia',pin:'074926',confirmPin:'074926'
  },legacy);
  assert.equal(ownerSession.code,200,JSON.stringify(ownerSession.data));
  const owner=ownerSession.cookie;
  async function invite(name,pin){
   const invited=await post('staff-create',{name,title:'Comercial',permissions:['agenda'],pin,confirmPin:pin},owner);
   assert.equal(invited.code,200,JSON.stringify(invited.data));
   const signed=await post('login',{pin});
   assert.ok(signed.cookie);
   return {id:invited.data.profile.id,cookie:signed.cookie};
  }
  const angeline=await invite('Angeline de prueba','064912');
  const other=await invite('Otra persona','064923');
  const today=panamaDate(),month=today.slice(0,7),id=randomUUID();
  const report=(cookie,selectedMonth=month)=>call('finance',{cookie,query:{month:selectedMonth}});
  const agenda=cookie=>call('agenda',{cookie,query:{from:today,to:today}});
  const task={id,version:0,title:'Preparar la propuesta',description:'',assignee:'Angeline de prueba',
   kind:'task',priority:'normal',status:'pending',due_date:today,tags:[]};
  const created=await post('task-save',task,owner);
  assert.equal(created.code,200);
  const rate={id,taskVersion:created.data.task.version,version:0,staffId:angeline.id,amount:'95.50'};
  assert.equal((await post('task-compensation',rate,angeline.cookie)).code,403);
  assert.equal((await post('task-compensation',{...rate,staffId:other.id},owner)).code,409);
  assert.equal((await post('task-compensation',{...rate,amount:'95.501'},owner)).code,400);
  assert.equal((await post('task-compensation',rate,owner)).code,200);
  assert.equal((await agenda(other.cookie)).data.items[0].compensation,undefined);
  assert.equal((await agenda(angeline.cookie)).data.items[0].compensation.amount_cents,9550);
  const planned=(await agenda(owner)).data.items[0].compensation;
  assert.equal((await post('task-payment',{id:planned.id,version:planned.version,paid:true,date:today},owner)).code,409);
  assert.equal((await report(angeline.cookie)).data.earned,0);

  const completed=await post('task-action',{id,version:created.data.task.version,operation:'status',status:'completed'},angeline.cookie);
  assert.equal(completed.code,200,JSON.stringify(completed.data));
  const waiting=(await report(angeline.cookie)).data;
  assert.equal(waiting.earned,9550);
  assert.equal(waiting.pending,9550);
  assert.equal(waiting.paid,0);
  assert.equal(waiting.payments[0].earned_on,today);
  assert.equal((await report(other.cookie)).data.earned,0);
  assert.ok(!Object.hasOwn(waiting,'entries'));

  const payment=waiting.payments[0];
  assert.equal((await post('task-payment',{id:payment.id,version:payment.version,paid:true,date:today},angeline.cookie)).code,403);
  assert.equal((await post('task-payment',{id:payment.id,version:payment.version,paid:true,date:today},owner)).code,200);
  assert.equal((await report(angeline.cookie)).data.pending,0);
  assert.equal((await report(angeline.cookie)).data.paid,9550);
  const modified={...task,version:completed.data.task.version,assignee:'Otra persona'};
  await assert.rejects(db.saveTask(id,modified.version,{...modified,link:''}),/task_compensation_assignee_locked/);
  await assert.rejects(db.saveTask(id,modified.version,{operation:'status',status:'pending'}),/task_compensation_paid_locked/);
  assert.equal((await post('task-action',{id,version:completed.data.task.version,operation:'delete'},owner)).code,200);
  assert.equal((await agenda(owner)).data.items.length,0);
  assert.equal((await report(angeline.cookie)).data.payments[0].task_id,null);

  const prior=new Date(month+'-01T12:00:00Z');
  prior.setUTCDate(0);
  const priorDate=prior.toISOString().slice(0,10);
  await pg.query('update public.portal_task_compensation set earned_on=$1 where id=$2',[priorDate,payment.id]);
  const currentReport=(await report(angeline.cookie)).data;
  assert.equal(currentReport.earned,0);
  assert.equal(currentReport.paid,9550);
  assert.equal((await report(angeline.cookie,priorDate.slice(0,7))).data.earned,9550);

  const entry={id:randomUUID(),version:0,title:'Diseño web',kind:'income',date:today,amount:'1000.00'};
  assert.equal((await post('finance-entry-save',entry,other.cookie)).code,403);
  const income=await post('finance-entry-save',entry,owner);
  assert.equal(income.code,200);
  const expense=await post('finance-entry-save',{...entry,id:randomUUID(),title:'Insumos',kind:'expense',amount:'100.25'},owner);
  assert.equal(expense.code,200);
  const finances=(await report(owner)).data;
  assert.equal(finances.income,100000);
  assert.equal(finances.expenses,10025);
  assert.equal(finances.paid,9550);
  assert.equal(finances.entries.length,2);
  assert.equal((await post('finance-entry-delete',{id:expense.data.id,version:expense.data.version},owner)).code,200);
  assert.equal((await report(owner)).data.expenses,0);

  const priced={...task,id:randomUUID(),title:'Nueva tarea con importe',compensationAmount:'47.25',staffId:angeline.id};
  assert.equal((await post('task-save',priced,angeline.cookie)).code,403);
  assert.equal((await post('task-save',{...priced,staffId:other.id},owner)).code,409);
  assert.equal((await agenda(owner)).data.items.length,0);
  const pricedResult=await post('task-save',priced,owner);
  assert.equal(pricedResult.code,200,JSON.stringify(pricedResult.data));
  assert.equal((await post('task-save',priced,owner)).code,200);
  assert.equal((await agenda(angeline.cookie)).data.items[0].compensation.amount_cents,4725);
  assert.equal((await post('task-action',{id:priced.id,version:1,operation:'status',status:'completed'},owner)).code,200);

  const unpriced={...task,id:randomUUID(),title:'Tarea completada sin importe',status:'completed'};
  assert.equal((await post('task-save',unpriced,owner)).code,200);
  assert.equal((await call('finance-payment-options',{cookie:angeline.cookie})).code,403);
  const options=(await call('finance-payment-options',{cookie:owner})).data;
  assert.ok(options.people.some(person=>person.id===angeline.id));
  const payable=options.tasks.find(option=>option.title===unpriced.title);
  const pricedOption=options.tasks.find(option=>option.title===priced.title);
  assert.equal(payable.staff_id,angeline.id);
  assert.equal(payable.amount_cents,null);
  assert.equal(pricedOption.amount_cents,4725);
  const register={id:payable.id,version:payable.version,staffId:angeline.id,amount:'26.00',date:today};
  assert.equal((await post('finance-payment-register',register,other.cookie)).code,403);
  assert.equal((await post('finance-payment-register',{...register,staffId:other.id},owner)).code,409);
  assert.equal((await post('finance-payment-register',{...register,date:priorDate},owner)).code,400);
  const retry=(await call('finance-payment-options',{cookie:owner})).data.tasks.find(option=>option.id===payable.id);
  assert.equal(retry.amount_cents,null);
  assert.equal(retry.version,payable.version);
  assert.equal((await post('finance-payment-register',register,owner)).code,200);
  assert.equal((await post('finance-payment-register',{id:pricedOption.id,version:pricedOption.version,staffId:angeline.id,date:today},owner)).code,200);
  const paid=(await report(angeline.cookie)).data;
  assert.equal(paid.paid,9550+4725+2600);
  assert.equal(paid.earned,4725+2600);
  assert.deepEqual((await call('finance-payment-options',{cookie:owner})).data.tasks,[]);

  // This recipient has no tasks. A direct payment is earned and paid in the same month.
  const manual={id:randomUUID(),version:0,staffId:other.id,title:'Diseño gráfico',amount:'38.00',date:today};
  const direct=(data,cookie=owner)=>post('finance-manual-payment-save',data,cookie);
  assert.equal((await direct(manual,angeline.cookie)).code,403);
  assert.equal((await direct({...manual,title:''})).code,400);
  assert.equal((await direct({...manual,amount:'0'})).code,400);
  assert.equal((await direct({...manual,date:'9999-01-01'})).code,400);
  assert.equal((await direct({...manual,staffId:randomUUID()})).code,409);
  const registered=await direct(manual);
  assert.equal(registered.code,200,JSON.stringify(registered.data));
  assert.equal(registered.data.task_id,null);
  assert.equal(registered.data.source,'manual');
  assert.deepEqual((await direct(manual)).data,registered.data);
  assert.equal((await direct({...manual,amount:'39.00'})).code,409);
  const otherReport=(await report(other.cookie)).data;
  assert.equal(otherReport.earned,3800);
  assert.equal(otherReport.paid,3800);
  assert.equal(otherReport.pending,0);
  assert.equal(otherReport.payments.length,1);
  assert.equal(otherReport.payments[0].title,'Diseño gráfico');
  assert.equal((await report(angeline.cookie)).data.payments.some(item=>item.id===manual.id),false);
  const teamReport=(await report(owner)).data;
  assert.equal(teamReport.paid,paid.paid+3800);
  assert.equal(teamReport.expenses,0);
  assert.equal(teamReport.payments.find(item=>item.id===payment.id).source,'task');
  assert.equal((await post('task-payment',{id:manual.id,version:1,paid:false},owner)).code,404);
  assert.equal((await post('finance-manual-payment-delete',{id:payment.id,version:payment.version},owner)).code,404);

  const correction={...manual,amount:'42.75',date:priorDate,version:registered.data.version};
  const corrected=await direct(correction);
  assert.equal(corrected.code,200,JSON.stringify(corrected.data));
  assert.deepEqual((await direct(correction)).data,corrected.data);
  assert.equal((await report(other.cookie)).data.paid,0);
  assert.equal((await report(other.cookie,priorDate.slice(0,7))).data.paid,4275);
  assert.equal((await post('finance-manual-payment-delete',{id:manual.id,version:1},owner)).code,409);
  assert.equal((await post('finance-manual-payment-delete',{id:manual.id,version:2},owner)).code,200);
  assert.equal((await report(other.cookie,priorDate.slice(0,7))).data.paid,0);

  await pg.exec('set role anon');
  await assert.rejects(pg.query('select * from public.portal_task_compensation'),/permission denied/);
  await assert.rejects(pg.query("select public.portal_finance_report(null,'2026-12-01')"),/permission denied/);
  await assert.rejects(pg.query('select public.portal_save_manual_payment(null,$1,0,null)',[manual.id]),/permission denied/);
  await pg.exec('reset role');
 }finally{await pg.close();}
});
