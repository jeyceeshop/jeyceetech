import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSite} from '../server/site-render.js';
import {defaultContent} from '../src/content-defaults.js';
import {renderPage,priceTable} from '../src/pages.js';
import {services,plans} from '../src/catalog.js';
import {billingLabel,priceFor,priceLabel} from '../src/pricing.js';
import {structuredData} from '../src/seo.js';
import {quoteWhatsApp} from '../src/whatsapp.js';

const template='<html><head><!--SEO_HEAD--></head><body><nav><!--APP_NAV--></nav><main id="main-content"><!--APP_MAIN--></main><footer><!--APP_FOOTER--></footer></body></html>';
const serviceData=slug=>structuredData('/servicios/'+slug)['@graph'].find(item=>item['@type']==='Service');

test('homepage has one static sculpture, editable copy and direct links',()=>{
 const content=defaultContent();
 const hero=()=>renderSite(template,'/',{content,version:1}).split('<section class="home-hero"')[1].split('</section>')[0];
 try{
  const initial=hero();
  assert.equal(initial.match(/class="home-visual"/g)?.length,1);
  assert.match(initial,/src="\/jey-cee-marble\.webp"/);
  assert.match(initial,/Ideas que <em>crecen\.<\/em>/);
  assert.doesNotMatch(initial,/data-edition|scene-controls|<button|01 \/ 03/);
  for(const url of [quoteWhatsApp(),'/servicios','/servicios#cotizador'])assert.ok(initial.includes('href="'+url+'"'));
  content.home.emphasis='Tu marca avanza.';
  content.home.description='Diseño & tecnología';
  assert.match(hero(),/Tu marca <em>avanza\.<\/em>/);
  assert.match(hero(),/Diseño &amp; tecnología/);
 }finally{renderSite(template,'/',{content:defaultContent(),version:0});}
});

test('public pages reuse published HTML without shipping a second copy of the catalog',()=>{
 const content=defaultContent();
 content.home.title='Prueba de edición';
 content.services['diseno-grafico'].plans.pro.items[0]='Detalle de otro servicio';
 try{
  const html=renderSite(template,'/',{content,version:2});
  assert.match(html,/<meta id="published-content"/);
  assert.ok(html.includes('Prueba de edición'));
  assert.ok(!html.includes('Detalle de otro servicio'));
  assert.ok(html.includes('Luxury in Every Detail'));
  const hero=html.split('<section class="home-hero"')[1].split('</section>')[0];
  assert.doesNotMatch(hero,/Proyecto publicado|href="\/portafolio\//);
  assert.ok(html.includes('href="/portafolio/proyectos-alheir"'));
  assert.ok(!html.includes('agency-references'));
  assert.equal(structuredData('/')['@graph'].find(n=>n['@type']==='Organization').slogan,'Luxury in Every Detail');
  for(const path of ['/checkout','/admin','/soporte','/seguimiento','/404']){
   assert.ok(!renderSite(template,path).includes('id="published-content"'),path);
  }
 }finally{renderSite(template,'/',{content:defaultContent(),version:0});}
});

test('service introduction, plan anchor and published USD offers use the same discounted prices',()=>{
 for(const service of services){
  const path='/servicios/'+service.slug;
  const intro=renderPage(path).html.split('<div class="service-layout">')[0];
  const offers=serviceData(service.slug).offers;
  const published=plans.filter(plan=>priceFor(service.slug,plan.id)!==null);
  assert.equal(offers.length,published.length);
  for(const [i,plan] of published.entries()){
   const base=priceFor(service.slug,plan.id);
   const expected=Math.round(Math.round(base*100)*90/100)/100;
   assert.equal(offers[i].price,expected);
   assert.equal(offers[i].priceCurrency,'USD');
   assert.equal(offers[i].name,plan.name+' · '+billingLabel(service.cadence));
   assert.ok(offers[i].url.endsWith(path+'#planes-servicio'));
  }
  assert.ok(intro.includes('Desde '+priceLabel(Math.min(...offers.map(o=>o.price)))+' '+billingLabel(service.cadence)));
  assert.ok(intro.includes(quoteWhatsApp(service.name)));
  assert.ok(intro.includes('href="#planes-servicio"'));
 }
});

test('custom quotes are omitted from structured prices and never shown as zero',()=>{
 const slug='desarrollo-web',content=defaultContent(),tiers=content.services[slug].plans;
 tiers.basico.price=null;
 tiers.pro.price=199;
 tiers.vip.price=150;
 try{
  const html=renderSite(template,'/servicios/'+slug,{content,version:5});
  assert.ok(html.includes('Desde '+priceLabel(135)));
  assert.deepEqual(serviceData(slug).offers.map(o=>o.price),[179.1,135]);
  assert.ok(priceTable().includes(quoteWhatsApp('Desarrollo web','Básico')));
  for(const plan of Object.values(tiers))plan.price=null;
  const custom=renderSite(template,'/servicios/'+slug,{content,version:6});
  assert.ok(custom.includes('<strong>A cotización</strong>'));
  assert.deepEqual(serviceData(slug).offers,[]);
  assert.ok(!priceTable().includes('$0<'));
 }finally{renderSite(template,'/',{content:defaultContent(),version:0});}
});

test('contact and support default to POST and need the challenge before enabling submission',()=>{
 for(const path of ['/contacto','/soporte']){
  const html=renderPage(path).html;
  assert.match(html,/<form id="request-form" method="post"/);
  assert.match(html,/<button[^>]*type="submit"[^>]* disabled>/);
 }
});
