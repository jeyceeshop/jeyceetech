import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readdir} from 'node:fs/promises';
import {workspaceFixture,install,migrations} from './workspace-fixture.js';
import {panamaDate} from '../src/proposals.js';
import {services,plans} from '../src/catalog.js';
import {products} from '../src/premium.js';
import {estimatorSection,recommend} from '../src/estimator.js';
import {priceFor} from '../src/pricing.js';
import {defaultContent} from '../src/content-defaults.js';
import {renderSite} from '../server/site-render.js';

test('estimates use the 84 published scopes, never accumulate discounts and respect the selected plan',()=>{
 const html=estimatorSection(services,products);
 const data=JSON.parse(html.split('data-catalog>')[1].split('</script>')[0]);
 assert.equal(data.length,21);
 for(const service of data){
  assert.equal(service.plans.length,4);
  for(const {id} of plans){
   const {selected,gap}=recommend(service.plans,id,0.01);
   assert.equal(selected.id,id);
   const base=priceFor(service.slug,id);
   assert.equal(selected.price,base===null?null:Math.round(base*90)/100);
   assert.equal(gap,base===null?null:Math.round(base*90)-1);
   assert.deepEqual(selected.items,products.find(p=>p.key===service.slug+'--'+id).items);
  }
 }
 const web=data.find(s=>s.slug==='desarrollo-web').plans;
 assert.equal(recommend(web,'vip',550).alternative.id,'pro');
 assert.equal(recommend(web,'pro',531).gap,0);
 assert.equal(recommend(web,'pro',1).alternative,null);
 assert.equal(recommend(web,'business',50).gap,null);
 assert.equal(recommend(web,'unknown',null).selected.id,'basico');
 assert.equal(recommend(web.map(p=>({...p,price:null})),'',20).selected.price,null);
 assert.ok(!estimatorSection([{slug:'x',name:'</script><i>'}],[]).includes('</script><i>'));
});

test('the estimator reflects updated prices, scope and exclusions in the same published snapshot',()=>{
 const doc=defaultContent();
 const render=content=>renderSite('<!--APP_MAIN-->','/servicios',{version:1,content});
 const tier=doc.services['desarrollo-web'].plans.pro;
 tier.price=610;
 tier.items[0]='Cobertura de prueba';
 tier.exclusions='Exclusión de prueba';
 try{
  const catalog=JSON.parse(render(doc).split('data-catalog>')[1].split('</script>')[0]);
  const actual=catalog.find(s=>s.slug==='desarrollo-web').plans.find(p=>p.id==='pro');
  assert.equal(actual.price,549);
  assert.equal(actual.items[0],tier.items[0]);
  assert.equal(actual.exclusions,tier.exclusions);
 }finally{render(defaultContent());}
});

test('private SQL schema, permissions, sales stages, follow-ups, filters and conversion totals',async t=>{
 const {pg,owner,call,entry,db}=await workspaceFixture();
 t.after(()=>pg.close());
 const run=(sql,args=[])=>pg.query(sql,args).then(r=>r.rows);
 await t.test('all migrations exercised, RLS active and only server roles can access portal objects',async()=>{
  const files=(await readdir(new URL('../database/',import.meta.url))).filter(s=>s.endsWith('.sql'));
  assert.deepEqual(files.sort(),[...migrations,'portal','admin-proposals-content'].map(s=>s+'.sql').sort());
  await install(pg,'portal-sales');
  // Emulate inherited grants of a new project, then check the hardening migration.
  await pg.exec('grant all on public.reviews to authenticated,anon; grant usage on sequence public.portal_staff_activity_id_seq to authenticated,anon;');
  await install(pg,'portal-access');
  const tables=await run(`select relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r'`);
  assert.equal(tables.length,20);
  assert.ok(tables.every(t=>t.relrowsecurity));
  for(const role of ['anon','authenticated']){
   assert.deepEqual(await run(`select relname from pg_class where relnamespace='public'::regnamespace and relkind='r'
     and has_table_privilege($1,oid,'select,insert,update,delete,truncate,references,trigger')`,[role]),[]);
   assert.deepEqual(await run(`select seqrelid from pg_sequence where has_sequence_privilege($1,seqrelid,'select,usage,update')`,[role]),[]);
   await pg.exec('set role '+role);
   try{
    await assert.rejects(run("select reference from public.portal_entries"),{code:'42501'});
    await assert.rejects(run("select public.portal_sales_pipeline('test',null,'',0)"),{code:'42501'});
   }finally{await pg.exec('reset role');}
   assert.deepEqual(await run(`select proname from pg_proc where pronamespace='public'::regnamespace
    and (has_function_privilege($1,oid,'execute') or (prosecdef and not coalesce(proconfig @> array['search_path=""'],false)))`,[role]),[]);
  }
  assert.equal((await run(`select has_function_privilege('service_role','public.portal_sales_pipeline(text,date,text,integer)','execute') as ok`))[0].ok,true);
  assert.equal((await run("select count(*) as n from pg_policies where schemaname='public'"))[0].n,0);
  assert.equal((await run("select public from storage.buckets where id='portal-task-files'"))[0].public,false);
  assert.equal((await run("select permissive from pg_policies where policyname='portal_task_files_private'"))[0].permissive,'RESTRICTIVE');
  assert.deepEqual(await db.salesPipeline('invalid-test-session',null,'',0),{forbidden:true});
 });
 const query=(filter={},cookie=owner.cookie)=>call('sales',cookie,undefined,filter);
 await t.test('sales requires an individual account, requests and proposals, checked by API and SQL',async()=>{
  assert.equal((await query({},'')).code,401);
  assert.equal((await query({month:'2026-13'})).code,400);
  assert.equal((await query({page:'-1'})).code,400);
  assert.equal((await query({stage:'invalid'})).code,400);
  assert.equal((await call('sales',owner.cookie,{})).code,405);
  for(const [permissions,pin] of [[['requests'],'056274'],[['requests','proposals'],'065873']]){
   const created=await call('staff-create',owner.cookie,{name:'Agente de prueba',title:'Comercial',permissions,pin,confirmPin:pin});
   assert.equal(created.code,200);
   const login=await call('login','',{pin});
   assert.equal(login.code,200);
   const permitted=permissions.includes('proposals');
   assert.equal((await query({},login.cookie)).code,permitted?200:403);
   const token=(await run('select token_hash from portal_staff_sessions where staff_id=$1',[created.data.profile.id]))[0].token_hash;
   assert.equal(Boolean((await db.salesPipeline(token,null,'',0)).forbidden),!permitted);
   await call('logout',login.cookie,{});
   assert.equal((await query({},login.cookie)).code,401);
   assert.ok((await db.salesPipeline(token,null,'',0)).forbidden);
  }
 });
 await t.test('orders, sales contacts, drafts, expired and paid quotes are counted once, with Panama dates',async()=>{
  const a=await entry(),b=await entry({kind:'ticket',topic:'cotizacion'}),c=await entry();
  await entry({kind:'ticket',topic:'soporte'});
  const d=await entry(),e=await entry(),f=await entry();
  const seedQuote=async(ref,num,status,expired=false,paid=false)=>{
   await run(`insert into portal_quotes(id,entry_reference,number,document,status,sent_at,expires_at,paid_at,staff_name,staff_role,content_hash,client_name)
    values($1,$2,$3,'{"totalCents":12345}',$4,case when $4='draft' then null else now() end,
    now()+$5::interval,case when $6 then now() end,'Equipo','Comercial','test','Cliente')`,[randomUUID(),ref,'COT-'+num,status,expired?'-1 day':'5 days',paid]);
  };
  await seedQuote(b.reference,1001,'draft');
  await seedQuote(c.reference,1002,'sent');
  await seedQuote(d.reference,1003,'sent',true);
  await seedQuote(e.reference,1004,'accepted');
  await seedQuote(f.reference,1005,'superseded');
  await seedQuote(f.reference,1006,'accepted',false,true);
  await run("update portal_entries set archived_at=now() where reference=$1",[f.reference]);
  await run("update portal_entries set created_at='2024-03-01 04:00Z' where reference=$1",[a.reference]);
  assert.equal((await query({month:'2024-02'})).data.total,1);
  assert.equal((await query({month:'2024-03'})).data.total,0);
  const report=(await query()).data;
  assert.deepEqual([report.total,report.proposed,report.accepted,report.paid,report.paidCents],[6,4,2,1,12345]);
  assert.equal(report.attention,1);
  assert.equal((await query({stage:'changes'})).data.matching,1);
  assert.equal((await query({stage:'paid'})).data.entries[0].quote,'COT-1006');
  assert.ok(!JSON.stringify(report).includes('cliente@example.test'));
  for(const prop of ['email','content','phone','tracking_hash','submission_key'])assert.ok(!(prop in report.entries[0]));
  await run(`insert into portal_tasks(id,title,assignee,kind,priority,status,due_date,entry_reference)
   values($1,'Devolver llamada','Equipo','follow_up','normal','pending',$2,$3)`,[randomUUID(),panamaDate(),a.reference]);
  assert.equal((await query({stage:'attention'})).data.entries.length,2);
  const agent=await call('login','',{pin:'065873'});
  const restricted=await query({},agent.cookie);
  assert.equal(restricted.code,200);
  assert.ok(restricted.data.entries.every(item=>item.follow_up===null));
  await run("update portal_entries set updated_at=now()-interval '49 hours' where reference=$1",[b.reference]);
  assert.equal((await query({stage:'attention'})).data.matching,2); // Borrador reciente
  await run("update portal_quotes set updated_at=now()-interval '49 hours' where entry_reference=$1",[b.reference]);
  assert.equal((await query({stage:'attention'})).data.matching,3);
  await run("update portal_entries set status='cancelled' where reference=$1",[b.reference]);
  assert.equal((await query({stage:'closed'})).data.matching,1);
  assert.equal((await query({stage:'attention'})).data.matching,2);
  for(let i=0;i<16;i++)await entry();
  const first=(await query()).data,second=(await query({page:'1'})).data;
  assert.equal(first.entries.length,20);
  assert.equal(second.entries.length,2);
  assert.equal(new Set([...first.entries,...second.entries].map(e=>e.reference)).size,22);
 });
});
