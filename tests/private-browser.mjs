// No network listener. Every browser request is intercepted and backed by disposable SQL.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {env} from './managed-fixture.js';
import {workspaceFixture} from './workspace-fixture.js';
import {makeAdminHandler} from '../server/admin.js';
import {makeOrdersHandler} from '../server/orders.js';
import {makeContactHandler} from '../server/contact.js';
import {makeTrackingHandler} from '../server/tracking.js';
import {makeContentHandler} from '../server/content.js';
import {makeSiteHandler} from '../server/site.js';
import reviewHandler from '../api/reviews.js';
import {createRequire} from 'node:module';
import {indexablePaths} from '../src/seo.js';

const origin='http://127.0.0.1:5198';
const output=process.env.JC_SCREENSHOTS;
const mail=[],errors=[],violations=[];
const axePath=createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const {db,pg}=await workspaceFixture();
// This process is disposable. Never read deployment credentials or contact a remote host.
process.env.SUPABASE_URL=env.SUPABASE_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY=env.SUPABASE_SERVICE_ROLE_KEY;
globalThis.fetch=async(url,options={})=>{
 if(!String(url).startsWith(env.SUPABASE_URL+'/rest/v1/reviews'))throw Error('Unexpected server egress');
 if(options.method==='POST'){
  const {author,rating,text,status}=JSON.parse(options.body);
  await pg.query('insert into public.reviews(author,rating,text,status) values ($1,$2,$3,$4)',[author,rating,text,status]);
  return new Response(null,{status:201});
 }
 return Response.json((await pg.query("select * from public.reviews where status='approved'")).rows);
};
const config={
 env,store:db,portalStore:db,
 notifier:async()=>{mail.push('notification');return 'sent';},
 transportFactory:()=>({async sendMail({to}){mail.push('smtp');return {accepted:[to]};}})
};
const api={
 '/api/orders':makeOrdersHandler(config),
 '/api/reviews':reviewHandler,
 '/api/content':makeContentHandler(config),
 '/api/contact':makeContactHandler(config),
 '/api/admin':makeAdminHandler(config),
 '/api/tracking':makeTrackingHandler(config)
};
const site=makeSiteHandler(config);
const dist=resolve('dist');
const rules=JSON.parse(await readFile('vercel.json','utf8')).headers;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
async function routeLab(route){
 const req=route.request(),url=new URL(req.url()),path=url.pathname;
 try{
  assert.equal(url.origin,origin);
  const headers={'cache-control':'no-store'};
  for(const rule of rules)if(['/(.*)',path].includes(rule.source)){
   for(const h of rule.headers)headers[h.key.toLowerCase()]=h.value;
  }
  const handler=api[path]||(indexablePaths.includes(path)?site:null);
  if(handler){
   let status=200,body='';
   const res={setHeader(key,value){headers[key.toLowerCase()]=String(value);},status(code){status=code;return this;},
    json(value){headers['content-type']='application/json';body=JSON.stringify(value);},send(value){body=value;}};
   const query=handler===site?{route:path}:Object.fromEntries(url.searchParams);
   await handler({method:req.method(),query,body:req.postDataJSON(),headers:{host:url.host,...await req.allHeaders()}},res);
   if(status>=400&&!(path==='/api/admin'&&status===401&&query.action==='session')){
    errors.push(path+' '+(query.action||'')+' '+status+' '+body.slice(0,130));
   }
   await route.fulfill({status,headers,body});
  }else{
   const file=resolve(dist,'.'+path+(extname(path)?'':'.html'));
   assert.ok(file.startsWith(dist+'/'));
   await route.fulfill({path:file,headers});
  }
 }catch(err){errors.push(err.message);await route.abort().catch(()=>{});}
}
async function pageAt(width){
 const context=await browser.newContext({viewport:{width,height:width===390?844:960},hasTouch:width<1024,locale:'es-PA',reducedMotion:'reduce',serviceWorkers:'block'});
 await context.route('**/*',routeLab);
 const page=await context.newPage();
 page.setDefaultTimeout(6000);
 page.on('pageerror',err=>errors.push(err.message));
 page.on('dialog',dialog=>dialog.accept());
 return page;
}
async function snapshot(p,name){
 await p.evaluate(()=>document.fonts.ready);
 const initial=p.viewportSize();
 await p.addScriptTag({path:axePath});
 for(const width of [390,768,1440]){
  await p.setViewportSize({width,height:width===390?844:960});
  await p.evaluate(()=>new Promise(requestAnimationFrame));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+width);
  if(width!==768){
   const findings=await p.evaluate(async()=>{
    const audit=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    return audit.violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target,v.nodes[0].failureSummary.slice(0,150)]);
   });
   if(findings.length)violations.push([name,width,findings]);
  }
  if(output){
   const selector={estimate:'#cotizador',tracking:'#tracking-result',sales:'#admin-sales-panel',home:'.home-hero'}[name];
   await p.evaluate(sel=>sel?document.querySelector(sel).scrollIntoView({block:'start'}):scrollTo(0,0),selector);
   await p.screenshot({path:output+'/'+name+'-'+width+'.jpg',quality:91,animations:'disabled'});
  }
 }
 await p.setViewportSize(initial);
}
async function checkPublicPages(){
 const page=await pageAt(390);
 const widths=[320,390,768,1024,1440];
 for(const path of indexablePaths){
  await page.goto(origin+path);
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('main h1').count(),1,path);
  for(const width of widths){
   await page.setViewportSize({width,height:width<768?844:960});
   const fits=await page.evaluate(async()=>{
    await new Promise(requestAnimationFrame);
    return document.documentElement.scrollWidth<=innerWidth+1;
   });
   assert.ok(fits,path+' · '+width);
  }
 }
 await page.context().close();
 console.log('OK · '+indexablePaths.length+' páginas públicas × '+widths.length+' anchos');
}
async function submit(p,selector){
 const form=p.locator(selector);
 const question=await form.locator('.antispam-question').innerText();
 const match=question.match(/(\d+)\s*([+−])\s*(\d+)/);
 assert.ok(match,selector+' '+question);
 await form.locator('[name=antispam_answer]').fill(String(+match[1]+(match[2]==='+'?1:-1)*Number(match[3])));
 await form.locator('[type=submit]').click();
}
try{
 if(output)await mkdir(output,{recursive:true});
 await checkPublicPages();
 const buyer=await pageAt(390),team=await pageAt(1440);
 await buyer.goto(origin+'/');
 await snapshot(buyer,'home');
 await buyer.click('.home-estimate');
 await buyer.waitForSelector('[data-scope]');
 const reachable=await buyer.evaluate(()=>{
  const seen=new Set(),root=document.querySelector('#cotizador');
  const choose=(control,value)=>{control.value=value;control.dispatchEvent(new Event('change'));};
  for(const button of root.querySelectorAll('[data-goal]')){
   button.click();
   const choice=root.querySelector('[data-choice]'),scope=root.querySelector('[data-scope]');
   for(const slug of [...choice.options].map(o=>o.value)){
    choose(choice,slug);
    for(const plan of [...scope.options].map(o=>o.value).filter(Boolean)){
     choose(scope,plan);
     const actual=new URL(root.querySelector('.estimate-summary .button').href).searchParams.get('plan');
     if(actual!==slug+'--'+plan)throw Error('Selección incorrecta para '+slug+' '+plan);
     seen.add(actual);
    }
   }
  }
  return seen.size;
 });
 assert.equal(reachable,84);
 await buyer.click('[data-goal="tiendas-online"]');
 assert.equal(await buyer.inputValue('[data-choice]'),'tiendas-online');
 await buyer.click('[data-goal="marketing-digital"]');
 await buyer.selectOption('[data-choice]','redes-sociales');
 assert.match(await buyer.innerText('[data-period]'),/mes/);
 await buyer.click('[data-goal="desarrollo-web"]');
 await buyer.selectOption('[data-scope]','business');
 assert.match(await buyer.innerText('.estimate-price'),/cotización/);
 await buyer.selectOption('[data-scope]','vip');
 await buyer.fill('[data-budget]','550');
 await buyer.click('.estimate-compare summary');
 assert.equal(await buyer.inputValue('[data-scope]'),'vip');
 assert.match(await buyer.innerText('.estimate-compare ul'),/6 páginas/);
 await buyer.click('[data-other]');
 assert.equal(await buyer.inputValue('[data-scope]'),'pro');
 assert.match(await buyer.innerText('.estimate-price'),/531/);
 const wa=decodeURIComponent(await buyer.getAttribute('.estimate-links a','href'));
 assert.ok(wa.includes('Desarrollo web')&&wa.includes('Pro')&&!wa.includes('550'));
 await buyer.context().grantPermissions(['clipboard-read','clipboard-write'],{origin});
 await buyer.click('[data-share]');
 const shared=await buyer.evaluate(()=>navigator.clipboard.readText());
 assert.equal(shared,origin+'/servicios?servicio=desarrollo-web&nivel=pro#cotizador');
 await buyer.goto(shared);
 await buyer.waitForSelector('[data-config]:visible');
 assert.equal(await buyer.inputValue('[data-scope]'),'pro');
 assert.equal(await buyer.inputValue('[data-budget]'),'');
 await buyer.fill('[data-budget]','550');
 await buyer.click('.estimate-jump');
 await snapshot(buyer,'estimate');
 await buyer.click('.estimate-summary .button');
 await buyer.waitForSelector('#checkout-form [type=submit]:enabled');
 assert.equal(await buyer.inputValue('#checkout-product'),'desarrollo-web--pro');
 for(const [key,value] of Object.entries({name:'Cliente de prueba',company:'Estudio del Istmo',email:'cliente@example.test',phone:'61234567',brief:'Sitio para presentar nuestro catálogo de servicios.'})){
  await buyer.fill('#checkout-form [name="'+key+'"]',value);
 }
 for(const field of await buyer.locator('#service-brief input[required]:not([type=checkbox]),#service-brief textarea[required]').all())await field.fill('Inicio, catálogo y contacto');
 for(const field of await buyer.locator('#service-brief select[required]').all())await field.selectOption({index:1});
 for(const group of await buyer.locator('#service-brief fieldset').all())await group.locator('input').first().check();
 await buyer.check('#checkout-form [name=privacy]');
 await submit(buyer,'#checkout-form');
 await buyer.waitForSelector('#brief-whatsapp');
 const reference=decodeURIComponent(await buyer.getAttribute('#brief-whatsapp','href')).match(/JC-\d+/)[0];
 console.log('OK · cotizador, presupuesto, plan, WhatsApp y solicitud '+reference);
 await team.goto(origin+'/admin');
 await team.fill('#admin-pin-login input[name=pin]','074926');
 await team.click('#admin-pin-login [type=submit]');
 await team.click('#tab-sales');
 await team.waitForSelector('[data-record]');
 assert.equal(await team.locator('.sales-row').count(),1);
 await team.click('[data-follow]');
 const editor=team.locator('[data-agenda-editor] form');
 await editor.waitFor();
 assert.equal(await editor.locator('[name=link]').inputValue(),reference);
 assert.equal(await editor.locator('[name=kind]').inputValue(),'follow_up');
 await editor.locator('[type=submit]').click();
 await editor.waitFor({state:'hidden'});
 await team.click('#tab-sales');
 await team.waitForSelector('[data-record]');
 assert.match(await team.innerText('.sales-row'),/Seguimiento/);
 await team.click('[data-record]');
 await team.click('[data-detail-view=quotes]');
 await team.click('[data-new-quote]');
 await team.fill('.quote-editor [name=deliveryTime]','15 días hábiles');
 await team.fill('.quote-editor [name=unitPrice]','531');
 await team.click('.quote-editor [type=submit]');
 await team.click('[data-send]');
 await team.waitForSelector('[data-withdraw]');
 console.log('OK · sesión, comercial, agenda vinculada y envío simulado de propuesta');
 await buyer.goto(origin+'/seguimiento');
 await buyer.click('#tracking-lookup .portal-small-button');
 assert.equal(await buyer.inputValue('#tracking-lookup [name=reference]'),reference);
 await buyer.waitForSelector('#tracking-lookup [type=submit]:enabled');
 await submit(buyer,'#tracking-lookup');
 await buyer.waitForSelector('[data-jump="tracking-verify"]');
 assert.equal(await buyer.locator('#tracking-quotes .quote-card').count(),0);
 await buyer.click('[data-jump="tracking-verify"]');
 await buyer.fill('#tracking-verify [name=contact]','cliente@example.test');
 await submit(buyer,'#tracking-verify');
 await buyer.waitForSelector('.quote-decision [type=submit]:enabled');
 await snapshot(buyer,'tracking');
 await buyer.click('[data-jump="tracking-message"]');
 await buyer.fill('#tracking-message textarea','Gracias, recibí la propuesta.');
 await submit(buyer,'#tracking-message');
 await buyer.waitForSelector('#tracking-messages :text("Gracias, recibí la propuesta.")');
 await buyer.click('[data-jump="tracking-quotes"]');
 await buyer.fill('.quote-decision [name=name]','Cliente de prueba');
 await buyer.check('.quote-decision [name=consent]');
 await submit(buyer,'.quote-decision');
 await buyer.waitForSelector('.tracking-offer :text("Propuesta aceptada")');
 await team.click('#tab-sales');
 await team.click('[data-record]');
 await team.click('[data-detail-view=quotes]');
 await team.click('[data-confirm-payment]');
 await team.waitForSelector('#admin-quotes :text("Pago confirmado")');
 await buyer.getByRole('button',{name:'Actualizar estado'}).click();
 await buyer.waitForSelector('.tracking-offer :text("Pago confirmado")');
 await buyer.click('#tracking-change');
 assert.equal(await buyer.inputValue('#tracking-lookup [name=contact]'),'');
 assert.equal(await buyer.locator('.quote-card').count(),0);
 console.log('OK · consulta, verificación, mensajes, aceptación, pago simulado, actualización y cierre');
 for(const support of [false,true]){
  await buyer.goto(origin+(support?'/soporte':'/contacto?tipo=cotizacion'));
  await buyer.waitForSelector('#request-form [type=submit]:enabled');
  if(support){
   await buyer.selectOption('#request-form [name=topic]',{index:1});
   await buyer.fill('#request-form [name=phone]','61234567');
  }
  await buyer.fill('#request-form [name=name]',support?'Caso de soporte':'Cliente de muestra');
  await buyer.fill('#request-form [name=email]','ejemplo@example.test');
  await buyer.fill('#request-form [name=message]','Necesito más información de este servicio.');
  await buyer.check('#request-form [name=privacy]');
  await submit(buyer,'#request-form');
  await buyer.waitForSelector('#request-result');
 }
 await team.click('#tab-sales');
 await team.waitForSelector('.sales-summary');
 assert.equal(await team.locator('.sales-row').count(),2);
 assert.match(await team.innerText('.sales-summary'),/50.*%/);
 assert.match(await team.innerText('.sales-summary'),/531/);
 await snapshot(team,'sales');
 await team.selectOption('[data-stage]','paid');
 await team.waitForFunction(()=>document.querySelectorAll('.sales-row').length===1);
 await team.click('[data-all]');
 await team.waitForFunction(()=>document.querySelectorAll('.sales-row').length===2);
 await team.click('#tab-content');
 await team.waitForSelector('.cms-form');
 await team.click('#tab-finance');
 await team.waitForSelector('[data-finance-add]:enabled');
 await team.click('#tab-staff');
 await team.waitForSelector('[data-team-content] :text("Dirección de prueba")');
 await team.click('#admin-logout');
 await team.waitForSelector('#admin-pin-login input[name=pin]');
 await buyer.goto(origin+'/resenas');
 await buyer.waitForSelector('#review-form button:text("Enviar reseña para revisión")');
 await buyer.fill('#review-form [name=author]','Prueba local');
 await buyer.fill('#review-form [name=text]','Ensayo de moderación en base desechable.');
 await buyer.check('#review-form .checkbox input');
 await submit(buyer,'#review-form');
 await buyer.waitForSelector('#review-form [role=status]:text("Reseña recibida")');
 assert.equal((await pg.query('select status from public.reviews')).rows[0].status,'pending');
 console.log('OK · filtros, contenido, finanzas, directorio, cierre de sesión y moderación local');
 assert.equal(mail.filter(m=>m==='smtp').length,3);
 assert.deepEqual(violations,[]);
 assert.deepEqual(errors,[]);
 console.log('OK · contacto comercial, soporte separado, conversión, importes, 84 combinaciones, 0 salidas de red');
}catch(err){
 console.error(errors,JSON.stringify(violations).slice(0,2500));
 for(const ctx of browser.contexts())for(const p of ctx.pages()){
  console.error(p.url(),await p.evaluate(()=>[...document.querySelectorAll('[role=status],:invalid:not(form)')].map(e=>e.validationMessage||e.innerText).filter(Boolean).slice(-6)).catch(()=>[]));
 }
 throw err;
}finally{await browser.close();await pg.close();}
