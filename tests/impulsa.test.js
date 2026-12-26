import test from 'node:test';
import assert from 'node:assert/strict';
import {csv} from '../src/impulsa-report.js';
import sharp from 'sharp';
import {workspaceFixture,install} from './workspace-fixture.js';
import {env} from './managed-fixture.js';
import {makeImpulsaHandler} from '../server/impulsa.js';
import {initialCampaign} from '../src/impulsa-data.js';

test('Impulsa en PostgreSQL: permisos, convocatoria, consentimiento, archivos, presupuesto y publicación',async t=>{
 const {db,pg,owner,call}=await workspaceFixture();
 t.after(()=>pg.close());
 await install(pg,'impulsa');
 const member=await call('staff-create',owner.cookie,{name:'Equipo de prueba',title:'Diseño',permissions:['agenda'],pin:'582964',confirmPin:'582964'});
 assert.equal(member.code,200);
 const user=await call('login','',{pin:'582964'});
 assert.equal(user.code,200);
 assert.equal((await call('impulsa',user.cookie,{op:'list'})).code,403);
 const admin=async body=>{
  const res=await call('impulsa',owner.cookie,body);
  if(res.code===503)throw Error(JSON.stringify(res.data));
  return res;
 };
 const mails=[];
 const handler=makeImpulsaHandler({env,store:db,transportFactory:()=>({sendMail:async m=>{mails.push(m);return {accepted:[m.to]};}})});
 const api=async(action,body,origin='https://fixture.test')=>{
  const res={setHeader(){},status(code){this.code=code;return this;},json(data){return {code:this.code,...data};}};
  return handler({query:{action},method:body?'POST':'GET',headers:{'content-type':'application/json',host:'fixture.test',origin},body},res);
 };
 assert.equal((await call('impulsa','',{op:'list'})).code,401);
 assert.deepEqual(await db.impulsa('list'),{forbidden:true});
 assert.equal((await pg.query("select has_function_privilege('anon','public.impulsa(text,jsonb,text)','execute') as access")).rows[0].access,false);
 const list=async()=> (await admin({op:'list'})).data.campaigns;
 const save={...initialCampaign,starts:'2020-01-01T00:00:00-05:00',ends:'2099-01-01T00:00:00-05:00',op:'save'};
 assert.equal((await admin(save)).code,200);
 const [c]=await list();
 assert.equal((await api('public')).campaign,undefined);
 Object.assign(save,{campaign:c.id,version:c.version,phase:'active',confirm:true});
 assert.equal((await admin(save)).code,400);
 save.reviewed=true;
 assert.equal((await admin(save)).code,200);
 const live=(await api('public')).campaign;
 assert.deepEqual(Object.keys((await api('summary')).campaign).sort(),['budget','ends','phase']);
 assert.equal((await admin({...save,version:live.version,phase:'paused'})).code,200);
 const paused=(await api('public')).campaign;
 assert.equal((await api('visit',{campaign:c.id,version:paused.version})).code,409);
 assert.equal((await admin({...save,version:paused.version})).code,200);
 const {campaign}=await api('public');
 const base={campaign:c.id,version:campaign.version};
 assert.equal((await api('visit',base)).code,200);
 const challenge=async()=>{
  const q=await api('challenge');
  return {token:q.token,answer:String(q.operation==='add'?q.a+q.b:q.a-q.b)};
 };
 const image=await sharp({create:{width:8,height:5,channels:3,background:'red'}}).png().toBuffer();
 const data={...base,antispam:await challenge(),consent:{terms:true,privacy:true,email:true},fields:{
  name:'Prueba interna',email:'test@example.org',phone:'+507 6123 4567',province:'Panamá',district:'Distrito',town:'Barrio',
  business:'Prueba SQL',category:'Otra',age:'Estoy comenzando',story:'Historia de prueba',instagram:'@test',logo:'Sí',identity:'No',online:'Sí',
  service:'desarrollo-web',challenge:'Dificultad de prueba',reason:'Motivo de prueba',impact:'Impacto de prueba'
 },utm:{utm_source:'instagram'},files:[image.toString('base64')]};
 assert.equal((await api('apply',data,'https://elsewhere.test')).code,403);
 for(const invalid of [{version:1},{website:'spam'},{consent:{}},{antispam:null},{files:['YWJj']},{fields:{...data.fields,email:'bad'}}]){
  assert.ok([400,409].includes((await api('apply',{...data,...invalid})).code));
 }
 const receipt=await api('apply',data);
 assert.equal(receipt.code,'JC-IMP-0001');
 assert.equal(receipt.mail,'sent');
 assert.match(mails[0].text,/JC-IMP-0001/);
 assert.equal((await api('apply',{...data,antispam:await challenge()})).code,409);
 Object.assign(data.fields,{email:'second@example.org',instagram:'second',phone:'+50761234568'});
 assert.equal((await api('apply',data)).code,409);
 assert.equal((await api('apply',{...data,antispam:await challenge()})).mail,'sent');
 const page=async()=> (await admin({op:'page',campaign:c.id})).data;
 const {entries,visits}=await page();
 assert.equal(visits,1);
 assert.equal(entries.length,2);
 const entry=entries[1];
 assert.equal(entry.consent.whatsapp,false);
 assert.equal(entry.utm.utm_source,'instagram');
 const file=await admin({op:'file',campaign:c.id,code:entry.code,position:1});
 assert.equal((await sharp(Buffer.from(file.data.image,'base64')).metadata()).format,'jpeg');
 assert.equal((await admin({op:'withdraw',channel:'email',code:entry.code,version:entry.version,campaign:c.id})).code,200);
 assert.equal((await page()).entries[1].consent.email,false);
 entry.version++;
 const review={op:'review',campaign:c.id,status:'selected',scores:{need:4,impact:5,feasibility:3},notes:'Nota privada',awards:[{service:'desarrollo-web',cents:150000}]};
 const results=await Promise.all(entries.map(({code,version})=>admin({...review,code,version})));
 assert.deepEqual(results.map(r=>r.code).sort(),[200,409]);
 const chosen=(await page()).entries.find(e=>e.amount);
 Object.assign(review,{code:chosen.code,version:chosen.version,visible:true,confirm:true});
 assert.equal((await admin(review)).code,400);
 review.permission_note='Permiso registrado en prueba';
 assert.equal((await admin(review)).code,409);
 assert.equal((await admin({...save,version:campaign.version,phase:'ended'})).code,200);
 assert.equal((await admin(review)).code,200);
 assert.equal((await admin(review)).code,409);
 const published=await api('public');
 assert.deepEqual(published.winners,[{business:'Prueba SQL',services:['Desarrollo web']}]);
 assert.doesNotMatch(JSON.stringify(published),/Nota privada|example.org|6123456|Permiso registrado/);
 assert.equal((await api('apply',data)).code,409);
});

test('Impulsa CSV conserva columnas y neutraliza fórmulas en contenido de participantes',()=>{
 assert.equal(csv([[' =1+1','+507','a"b','@a']]),'\uFEFF"\' =1+1","\'+507","a""b","\'@a"');
});
