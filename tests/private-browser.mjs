// No network listener. Every browser request is intercepted and backed by disposable SQL.
import {makeImpulsaHandler} from '../server/impulsa.js';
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
const {db,pg,call,owner}=await workspaceFixture();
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
 '/api/impulsa':makeImpulsaHandler(config),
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
  if(path==='/test-only-axe.js')return route.fulfill({path:axePath,contentType:'application/javascript'});
  const headers={'cache-control':'no-store'};
  for(const rule of rules)if(['/(.*)',path].includes(rule.source)||rule.source==='/admin/:path*'&&(path==='/admin'||path.startsWith('/admin/'))){
   for(const h of rule.headers)headers[h.key.toLowerCase()]=h.value;
  }
  const handler=api[path]||(indexablePaths.includes(path)?site:null);
  if(handler){
   let status=200,body='';
   const res={setHeader(key,value){headers[key.toLowerCase()]=String(value);},status(code){status=code;return this;},
    json(value){headers['content-type']='application/json';body=JSON.stringify(value);},send(value){body=value;}};
   const query=handler===site?{route:path}:Object.fromEntries(url.searchParams);
   await handler({method:req.method(),query,body:req.postDataJSON(),headers:{host:url.host,...await req.allHeaders()}},res);
   if(status>=400&&!(path==='/api/admin'&&status===401&&['session','sales'].includes(query.action))){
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
 page.on('console',msg=>{if(msg.text().startsWith('CSP:'))errors.push(msg.text());});
 await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>console.warn('CSP:'+e.effectiveDirective)));
 page.on('dialog',dialog=>dialog.accept());
 return page;
}
async function snapshot(p,name){
 await p.evaluate(()=>document.fonts.ready);
 const initial=p.viewportSize();
 await p.addScriptTag({url:origin+'/test-only-axe.js'});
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
   const selector={estimate:'#cotizador',tracking:'#tracking-result',sales:'#admin-sales-panel',home:'.home-hero',reviews:'.review-banner',checkout:'#checkout-form',agenda:'#admin-agenda-panel',finance:'#admin-finance-panel',inbox:'#admin-requests-panel',login:'#admin-app',contact:'#request-form',support:'#request-form'}[name];
   await p.evaluate(sel=>sel?document.querySelector(sel).scrollIntoView({block:'start'}):scrollTo(0,0),selector);
   await p.screenshot({path:output+'/'+name+'-'+width+'.jpg',quality:91,animations:'disabled'});
  }
 }
 await p.setViewportSize(initial);
}
async function checkImpulsa(){
 const p=await pageAt(390),admin=await pageAt(1440);
 await admin.goto(origin+'/admin');
 await admin.fill('#admin-pin-login input[name=pin]','074926');
 await admin.click('#admin-pin-login [type=submit]');
 await admin.click('#tab-impulsa');
 await admin.click('#ia-settings button');
 await admin.waitForSelector('#ia-feedback:text("Convocatoria guardada")');
 await p.goto(origin+'/impulsa');
 await p.waitForSelector('#impulsa p:text("No hay una convocatoria")');
 assert.equal(await p.locator('#impulsa .imp-form,#impulsa [data-pick]').count(),0);
 assert.equal(await p.locator('#impulsa .imp-art').count(),1);
 const draft=await admin.context().newPage();
 await draft.goto(new URL(await admin.getAttribute('#admin-impulsa-panel a[target=_blank]','href'),origin).href);
 await draft.waitForSelector('.imp-form');
 assert.ok(await draft.locator('.imp-form [type=submit]').isDisabled());
 await draft.locator('.imp-art').evaluate(img=>img.decode());
 if(output){
  await draft.setViewportSize({width:1440,height:1080});
  await draft.screenshot({path:output+'/borrador.png',animations:'disabled'});
  await draft.setViewportSize({width:390,height:1200});
  await draft.screenshot({path:output+'/borrador-movil.png',animations:'disabled'});
 }
 await draft.close();
 await admin.click('#admin-impulsa-panel summary');
 for(const [name,value] of [['starts','2020-01-01T00:00'],['ends','2099-01-01T00:00']])await admin.fill('#ia-settings [name='+name+']',value);
 await admin.check('#ia-settings [name=reviewed]');
 await admin.selectOption('#ia-settings [name=phase]','active');
 await admin.click('#ia-settings button');
 await admin.waitForSelector('#ia-picker option:has-text("Activa")',{state:'attached'});
 await p.goto(origin+'/?utm_source=instagram');
 if(await p.locator('.christmas-dialog[open]').count())await p.keyboard.press('Escape');
 assert.equal(await p.locator('.imp-banner,main a[href*="/impulsa"]').count(),0);
 for(const width of [1060,390]){
  await p.setViewportSize({width,height:800});
  assert.equal(await p.locator('header nav a[href*="/impulsa"]').count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await p.setViewportSize({width:390,height:844});
 await p.goto(origin+'/impulsa?utm_source=instagram');
 await p.waitForSelector('.imp-form');
 await p.locator('.imp-art').evaluate(img=>img.decode());
 assert.ok(await p.locator('.imp-art').evaluate(img=>img.getBoundingClientRect().bottom<=innerHeight));
 const hero=p.locator('.imp-top');
 assert.match(await hero.innerText(),/benéfica/i);
 assert.match(await hero.innerText(),/regalo de Jey Cee/);
 assert.match(await hero.innerText(),/\$2,000/);
 assert.ok(await hero.getByRole('link',{name:'Postular gratis'}).evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
 await snapshot(p,'impulsa');
 for(const width of [320,390,768,1024,1440]){
  await p.setViewportSize({width,height:844});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await p.setViewportSize({width:390,height:844});
 assert.equal(await p.locator('.imp-service').count(),21);
 await hero.locator('a[href="#beneficios"]').tap();
 for(const [family,service] of [['design','identidad-de-marca'],['marketing','marketing-digital'],['web','desarrollo-web']]){
  await p.locator('.imp-categories [aria-controls="imp-'+family+'"]').tap();
  assert.ok(await p.locator('[data-pick="'+service+'"]').isVisible());
  assert.equal(await p.locator('.imp-examples:visible').count(),1);
 }
 await p.click('[data-pick="desarrollo-web"]');
 const form=p.locator('.imp-form');
 assert.match(await form.locator('.imp-choice').innerText(),/Desarrollo web/);
 const fill=async values=>{for(const [name,value] of Object.entries(values))await form.locator('[name='+name+']').fill(value);};
 const choose=async values=>{for(const [name,value] of Object.entries(values))await form.locator('[name='+name+']').selectOption(value);};
 const next=()=>form.locator('button:text("Continuar")').click();
 await fill({name:'Prueba de navegador',email:'test@example.test',phone:'+507 61234567',district:'Distrito',town:'Barrio'});
 await choose({province:'Panamá'});
 await next();
 await fill({business:'Prueba de validación',instagram:'@prueba',story:'Probando el registro de negocio.'});
 await choose({category:'Otra',age:'Estoy comenzando',logo:'Sí',identity:'No',online:'Sí'});
 await next();
 assert.equal(await form.locator('[name=service]').inputValue(),'desarrollo-web');
 await fill({challenge:'Reto de prueba',reason:'Motivo de prueba',impact:'Impacto de prueba'});
 await form.locator('[name=photos]').setInputFiles('public/social-preview.jpg');
 await next();
 await form.locator('[data-edit="2"]').tap();
 assert.equal(await form.locator('[name=challenge]').inputValue(),'Reto de prueba');
 assert.equal(await form.locator('[name=photos]').evaluate(input=>input.files.length),1);
 await next();
 await p.locator('[data-pick="desarrollo-web"]').click();
 assert.match(await form.locator('.imp-review').innerText(),/Desarrollo web/);
 await form.locator('[name=terms]').check();
 await form.locator('[name=privacy]').check();
 assert.equal(await form.locator('[name=promoEmail]').isChecked(),false);
 assert.equal(await form.locator('[name=promoPhone]').isChecked(),false);
 await form.locator('[name=promoEmail]').check();
 await p.waitForSelector('.antispam-question:text("Cuánto")');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await submit(p,'.imp-form');
 await p.waitForSelector('.imp-success:has-text("JC-IMP-0001")');
 await admin.click('#admin-impulsa-panel [data-refresh]');
 await admin.click('.ia-entry');
 await admin.click('#ia-detail [data-photo]');
 await admin.waitForSelector('#ia-photo img');
 await snapshot(admin,'impulsa-admin');
 for(const key of ['need','feasibility','impact'])await admin.selectOption('#ia-review [name='+key+']','4');
 await admin.selectOption('#ia-review [name=status]','selected');
 await admin.click('#ia-review [data-add]');
 await admin.selectOption('.ia-award select','diseno-grafico');
 await admin.fill('.ia-award input','200');
 await admin.click('#ia-review button:text("Guardar evaluación")');
 await admin.waitForSelector('#ia-feedback:text("Evaluación guardada")');
 for(const format of ['xlsx','csv']){
  const [download]=await Promise.all([admin.waitForEvent('download'),admin.click('[data-export='+format+']')]);
  const bytes=await readFile(await download.path());
  if(format==='xlsx')assert.equal(bytes.slice(0,2).toString(),'PK');
  else assert.match(bytes.toString(),/JC-IMP-0001/);
 }
 await admin.context().close();
 await p.context().close();
 console.log('OK · Impulsa, activación privada, formulario, imágenes, evaluación y exportaciones');
}
async function checkChristmas(){
 const page=await pageAt(390);
 const greeting=page.getByRole('dialog',{name:'¡Feliz Navidad!'});
 const setTime=time=>page.clock.setFixedTime(new Date(time+'-05:00'));
 await setTime('2026-12-24T23:59:59');
 await page.goto(origin+'/');
 assert.equal(await greeting.count(),0);
 await setTime('2026-12-25T00:00:00');
 await page.reload();
 await greeting.waitFor();
 await snapshot(page,'christmas');
 await page.setViewportSize({width:568,height:320});
 assert.ok(await greeting.evaluate(el=>el.scrollHeight===el.clientHeight && el.scrollWidth===el.clientWidth));
 await greeting.getByRole('button',{name:'Entrar al sitio'}).click();
 await greeting.waitFor({state:'detached'});
 await page.goto(origin+'/servicios');
 assert.equal(await greeting.count(),0);
 await page.evaluate(()=>sessionStorage.clear());
 await setTime('2026-12-25T23:59:59');
 await page.reload();
 await greeting.waitFor();
 await setTime('2026-12-26T00:00:00');
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await page.waitForSelector('.christmas-dialog',{state:'detached'});
 await page.evaluate(()=>sessionStorage.clear());
 await page.reload();
 assert.equal(await greeting.count(),0);
 assert.equal(await page.locator('header .brand--christmas').count(),1);
 assert.equal(await page.locator('.christmas-snow,.year-greeting').count(),0);
 await page.setViewportSize({width:390,height:844});
 await page.goto(origin+'/');
 assert.equal(await greeting.count(),0);
 assert.equal(await page.locator('.year-greeting,.year-dedication,.year-clock').count(),0);
 await page.locator('.home-visual img').evaluate(img=>img.decode());
 assert.match(await page.locator('.home-visual img').evaluate(img=>img.currentSrc),/jey-cee-marble/);
 const snow=page.locator('.christmas-snow span').first();
 assert.equal(await snow.evaluate(el=>getComputedStyle(el).animationName),'none');
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.getByRole('button',{name:'Pausar animaciones'}).click();
 assert.equal(await snow.evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
 await page.getByRole('button',{name:'Reanudar animaciones'}).click();
 assert.equal(await snow.evaluate(el=>getComputedStyle(el).animationPlayState),'running');
 await setTime('2027-01-01T00:00:00');
 await page.reload();
 assert.equal(await page.getByRole('timer').count(),0);
 assert.equal(await page.getByText('¡Feliz Año Nuevo!',{exact:true}).count(),0);
 assert.equal(await page.locator('.year-greeting,.year-dedication').count(),0);
 assert.equal(await page.locator('.christmas-snow').count(),1);
 assert.equal(await page.locator('header .brand--christmas').count(),1);
 assert.match(await page.locator('.home-visual img').getAttribute('src'),/jey-cee-marble/);
 await page.context().close();
 console.log('OK · Gorro y nieve sin anuncio de Año Nuevo y saludo limitado al 25 en Panamá');
}
async function checkAdminWorkspace(){
 const p=await pageAt(390);
 await p.goto(origin+'/admin/demo');
 await p.waitForSelector('#admin-list [data-reference]');
 const rows=p.locator('#admin-list [data-reference]');
 assert.equal(await rows.count(),3);
 await p.click('[data-summary=tickets]');
 assert.equal(await rows.count(),1);
 assert.equal(await p.inputValue('#admin-kind'),'ticket');
 await p.click('[data-summary=waiting]');
 assert.equal(await p.inputValue('#admin-status'),'waiting_client');
 await rows.first().click();
 await p.waitForSelector('#admin-detail');
 assert.equal(await p.isVisible('.admin-inbox'),false);
 await p.click('[data-detail-view=thread]');
 await p.waitForSelector('#admin-reply-form');
 await p.click('[data-back]');
 assert.equal(await rows.count(),1);
 assert.equal(await p.inputValue('#admin-status'),'waiting_client');
 await p.click('#admin-reset');
 await p.fill('#admin-search input','JC-0001');
 await p.press('#admin-search input','Enter');
 assert.equal(await rows.count(),1);
 await rows.first().click();
 await p.click('[data-request-archive]');
 await p.click('#admin-inbox-archived');
 await rows.first().click();
 await p.click('[data-request-archive]');
 await p.click('[data-summary=active]');
 assert.equal(await rows.count(),3);
 await p.click('.desk-menu');
 await p.click('#tab-agenda');
 await p.waitForSelector('[data-agenda-add]');
 assert.equal(await p.getAttribute('.desk-menu','aria-expanded'),'false');
 await p.click('.desk-menu');
 await p.keyboard.press('Escape');
 assert.equal(await p.isVisible('#desk-sections'),false);
 await p.setViewportSize({width:1366,height:850});
 await p.click('#tab-requests');
 await rows.first().click();
 await p.waitForSelector('#admin-detail');
 assert.ok(await p.isVisible('.admin-inbox'));
 await p.context().close();
 console.log('OK · menú móvil, filtros, ficha, historial, archivo y restauración');
}
async function checkPublicMotion(){
 for(const width of [390,1440]){
  const p=await pageAt(width);
  await p.clock.setFixedTime(new Date('2026-12-27T12:00:00-05:00'));
  await p.addInitScript(()=>addEventListener('pagereveal',event=>{
   const transition=event.viewTransition;
   if(!transition)return;
   window.artworkTransition=transition.ready.then(()=>{
    const targets=document.getAnimations().map(anim=>anim.effect.pseudoElement);
    return ['group','new'].every(part=>targets.includes('::view-transition-'+part+'(jc-art)'));
   });
  }));
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.goto(origin+'/');
  await p.waitForSelector('html.jc-motion');
  await p.evaluate(()=>scrollTo({top:375,behavior:'instant'}));
  await p.waitForFunction(()=>new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.home-visual img')).transform).m42>5);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForFunction(()=>!document.documentElement.classList.contains('jc-motion'));
  assert.equal(await p.locator('.home-visual img').evaluate(el=>getComputedStyle(el).transform),'none');
  if(width>390)await p.emulateMedia({reducedMotion:'no-preference'});
  await p.goto(origin+'/portafolio?categoria=branding');
  const image=p.locator('.portfolio-card[href="/portafolio/marea-estudio"] img');
  if(width===390)await image.tap();
  else{
   await image.hover({position:{x:20,y:20}});
   await p.waitForFunction(()=>document.querySelector('.portfolio-card img[style*="--pan-x"]'));
   await image.click();
  }
  await p.waitForURL(origin+'/portafolio/marea-estudio');
  const shared=await p.evaluate(()=>window.artworkTransition);
  if(width===390)assert.equal(shared,undefined);
  else if(await p.evaluate(()=>'CSSViewTransitionRule' in window))assert.equal(shared,true);
  const trigger=p.getByRole('button',{name:'Ampliar imagen'});
  if(width===390)await trigger.tap();
  else await trigger.click();
  const dialog=p.getByRole('dialog',{name:'MAREA'});
  await dialog.waitFor();
  if(width===390)await snapshot(p,'project-viewer');
  await dialog.getByRole('button',{name:'Acercar'}).click();
  const stage=dialog.locator('.jc-inspection');
  const left=await stage.evaluate(el=>el.scrollLeft);
  assert.ok(left>0);
  await p.keyboard.press('ArrowRight');
  await p.waitForFunction(x=>document.querySelector('.jc-inspection').scrollLeft>x,left);
  if(width===390)await stage.locator('img').tap();
  else await stage.locator('img').click();
  await dialog.getByRole('button',{name:'Acercar'}).waitFor();
  await p.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  assert.ok(await trigger.evaluate(el=>el===document.activeElement));
  await p.goBack();
  await p.waitForURL(origin+'/portafolio?categoria=branding');
  await p.locator('[data-portfolio-filter="branding"][aria-pressed="true"]').waitFor();
  assert.equal(await p.locator('.portfolio-card:visible').count(),3);
  await p.context().close();
 }
 console.log('OK · escultura, movimiento reducido, transición, visor, teclado, tacto y filtros');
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
 await checkPublicMotion();
 await checkImpulsa();
 await checkChristmas();
 await checkAdminWorkspace();
 await checkPublicPages();
 const buyer=await pageAt(390),team=await pageAt(1440);
 await buyer.goto(origin+'/');
 if(await buyer.locator('.christmas-dialog[open]').count())await buyer.keyboard.press('Escape');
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
 await buyer.check('#checkout-form [name=advisoryReview]');
 assert.match(await buyer.innerText('#advisory-note'),/511/);
 await snapshot(buyer,'checkout');
 await buyer.check('#checkout-form [name=privacy]');
 await submit(buyer,'#checkout-form');
 await buyer.waitForSelector('#brief-whatsapp');
 const reference=decodeURIComponent(await buyer.getAttribute('#brief-whatsapp','href')).match(/JC-\d+/)[0];
 const savedOrder=(await pg.query("select price,content from public.portal_entries where kind='order'")).rows[0];
 assert.equal(Number(savedOrder.price),531);
 assert.match(savedOrder.content,/SOLICITUD DE CRÉDITO/);
 console.log('OK · cotizador, crédito solicitado sin descontar, plan, WhatsApp y solicitud '+reference);
 await team.goto(origin+'/admin');
 await team.waitForSelector('#admin-pin-login input[name=pin]');
 await snapshot(team,'login');
 await team.fill('#admin-pin-login input[name=pin]','074926');
 await team.click('#admin-pin-login [type=submit]');
 await team.waitForSelector('#admin-list [data-reference]');
 await snapshot(team,'inbox');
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
 await snapshot(team,'agenda');
 await team.click('#tab-sales');
 await team.waitForSelector('[data-record]');
 assert.match(await team.innerText('.sales-row'),/Seguimiento/);
 await team.click('[data-record]');
 await team.click('[data-detail-view=quotes]');
 await team.click('[data-new-quote]');
 await team.fill('.quote-editor [name=deliveryTime]','15 días hábiles');
 assert.equal(Number(await team.inputValue('.quote-editor [name=unitPrice]')),531);
 assert.match(await team.inputValue('.quote-editor [name=title]'),/Desarrollo web · Pro/);
 assert.match(await team.innerText('.quote-editor .portal-warning'),/Crédito de asesoría/);
 await team.fill('.quote-editor [name=unitPrice]','0.50');
 await team.fill('.quote-editor [name=tax]','7');
 assert.match(await team.innerText('.quote-editor [data-total]'),/0\.54/);
 await team.fill('.quote-editor [name=unitPrice]','531');
 await team.fill('.quote-editor [name=tax]','0');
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
 assert.equal(await buyer.locator('[data-print-quote]').count(),0);
 assert.doesNotMatch(await buyer.innerText('#tracking-summary'),/Desarrollo web|Sin definir|531/);
 assert.equal(await buyer.locator('#tracking-quotes .quote-card').count(),0);
 await buyer.click('[data-jump="tracking-verify"]');
 await buyer.fill('#tracking-verify [name=contact]','cliente@example.test');
 await submit(buyer,'#tracking-verify');
 await buyer.waitForSelector('.quote-decision [type=submit]:enabled');
 await snapshot(buyer,'tracking');
 await buyer.evaluate(()=>{window.print=()=>{};});
 await buyer.click('[data-print-quote]');
 await buyer.emulateMedia({media:'print'});
 const paper=await buyer.innerText('body');
 assert.match(paper,/COT-0001/);
 assert.match(paper,/531/);
 assert.doesNotMatch(paper,/cliente@example.test|Historial y conversación|Confirmar respuesta|Cerrar consulta/);
 if(output)await buyer.pdf({path:output+'/propuesta-ficticia.pdf',format:'A4',margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'}});
 await buyer.evaluate(()=>dispatchEvent(new Event('afterprint')));
 assert.equal(await buyer.locator('#print-proposal').count(),0);
 await buyer.emulateMedia({media:'screen'});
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
 await buyer.getByRole('button',{name:'Olvidar en este navegador'}).click();
 assert.equal(await buyer.evaluate(()=>localStorage.getItem('jeycee-order-numbers-v1')),null);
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
  await snapshot(buyer,support?'support':'contact');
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
 await snapshot(team,'finance');
 await team.click('[data-finance-add]');
 const movement=team.locator('#admin-finance-panel dialog[open] form');
 await movement.locator('[name=title]').fill('Ingreso de prueba');
 await movement.locator('[name=amount]').fill('38.15');
 await movement.locator('[type=submit]').click();
 await team.waitForSelector('[data-finance-status]:text("Movimiento guardado")');
 assert.match(await team.innerText('[data-finance-content]'),/38\.15/);
 await team.click('[data-entry]');
 await team.click('[data-finance-delete]');
 await team.waitForSelector('[data-finance-status]:text("Movimiento eliminado")');
 assert.doesNotMatch(await team.innerText('[data-finance-content]'),/Ingreso de prueba/);
 const member=await call('staff-create',owner.cookie,{name:'Diseño de prueba',title:'Diseño',permissions:['agenda'],pin:'582964',confirmPin:'582964'});
 assert.equal(member.code,200);
 await team.click('[data-team-payment]');
 const payment=team.locator('#admin-finance-panel dialog[open] form');
 await payment.locator('[name=staffId]').selectOption(member.data.profile.id);
 assert.equal(await payment.locator('[name=paymentType]').inputValue(),'manual');
 await payment.locator('[name=title]').fill('Diseño gráfico sin tarea');
 await payment.locator('[name=amount]').fill('38');
 await payment.locator('[type=submit]').click();
 await team.waitForSelector('[data-finance-status]:text("Pago registrado")');
 const staff=await pageAt(390);
 await staff.goto(origin+'/admin');
 await staff.fill('#admin-pin-login input[name=pin]','582964');
 await staff.click('#admin-pin-login [type=submit]');
 await staff.click('.desk-menu');
 await staff.click('#tab-finance');
 assert.equal(await staff.locator('#tab-sales,#tab-staff,#tab-requests,#tab-content,[data-team-payment],[data-finance-add]').count(),0);
 await staff.waitForSelector('[data-finance-content] :text("Diseño gráfico sin tarea")');
 assert.match(await staff.innerText('[data-finance-content]'),/38\.00/);
 await staff.click('#admin-logout');
 await staff.waitForSelector('#admin-pin-login input[name=pin]');
 await staff.context().close();
 await team.click('[data-manual-payment]');
 await team.click('[data-remove-manual]');
 await team.waitForSelector('[data-finance-status]:text("Pago eliminado")');
 console.log('OK · pago directo ficticio, visibilidad del empleado y retiro del registro de prueba');
 await team.click('#tab-staff');
 await team.waitForSelector('[data-team-content] :text("Dirección de prueba")');
 const otherTab=await team.context().newPage();
 await otherTab.goto(origin+'/admin');
 await otherTab.click('#tab-sales');
 await otherTab.waitForSelector('.sales-row');
 await team.click('#admin-logout');
 await team.waitForSelector('#admin-pin-login input[name=pin]');
 await otherTab.click('#admin-sales-panel [data-refresh]');
 await otherTab.waitForSelector('h1:text("Sesión finalizada")');
 assert.equal(await otherTab.locator('.admin-shell').count(),0);
 await otherTab.close();
 await buyer.goto(origin+'/resenas');
 await buyer.waitForSelector('#review-form button:text("Enviar reseña para revisión")');
 await buyer.fill('#review-form [name=author]','Prueba local');
 await buyer.fill('#review-form [name=text]','Ensayo de moderación en base desechable.');
 assert.equal(await buyer.locator('#review-form [name=rating]:checked').count(),0);
 await buyer.locator('#review-form [name=rating][value="3"] + span').click();
 await buyer.check('#review-form .checkbox input');
 await snapshot(buyer,'reviews');
 await submit(buyer,'#review-form');
 await buyer.waitForSelector('#review-form [role=status]:text("Reseña recibida")');
 assert.deepEqual((await pg.query('select status,rating from public.reviews')).rows[0],{status:'pending',rating:3});
 await buyer.route('**/api/reviews',r=>r.fulfill({status:503,json:{configured:false}}));
 await buyer.reload();
 await buyer.waitForSelector('#review-list a[href^="mailto:"]');
 assert.equal(await buyer.locator('#review-form').isVisible(),false);
 await buyer.route('**/api/content',r=>r.fulfill({status:503,json:{error:'Sin catálogo de prueba'}}));
 await buyer.goto(origin+'/checkout?plan=desarrollo-web--pro');
 await buyer.waitForSelector('main [role=alert]');
 assert.equal(await buyer.locator('#checkout-form,#order-summary').count(),0);
 assert.equal(await buyer.locator('main a[href^="https://wa.me/"]').count(),1);
 console.log('OK · impresión aislada, alta y baja de movimiento, sesión caducada, contingencia de catálogo y reseñas');
 console.log('OK · filtros, contenido, finanzas, directorio, cierre de sesión y moderación local');
 assert.equal(mail.filter(m=>m==='smtp').length,4);
 if(violations.length)throw Error('Accessibility or presentation failures: '+JSON.stringify(violations).slice(0,1800));
 assert.deepEqual(errors,[]);
 console.log('OK · contacto comercial, soporte separado, conversión, importes, 84 combinaciones, 0 salidas de red');
}catch(err){
 console.error(errors,JSON.stringify(violations).slice(0,2500));
 for(const ctx of browser.contexts())for(const p of ctx.pages()){
  console.error(p.url(),await p.evaluate(()=>[...document.querySelectorAll('[role=status],:invalid:not(form)')].map(e=>e.validationMessage||e.innerText).filter(Boolean).slice(-6)).catch(()=>[]));
 }
 throw err;
}finally{await browser.close();await pg.close();}
