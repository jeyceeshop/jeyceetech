import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {releaseIssues} from '../scripts/check-release.mjs';
import {projectBriefContent} from '../src/brief-schema.js';
import {products} from '../src/premium.js';
import {env} from './managed-fixture.js';
import {newProposal} from '../src/admin-quotes.js';
import {proposalTotals,normalizeProposal} from '../src/proposals.js';
import {makeSiteHandler} from '../server/site.js';

test('release check separates staging and public tracking links without printing credentials',()=>{
 const staging={...env,PUBLIC_SITE_URL:'https://stage.example.test'};
 const live={...env,PUBLIC_SITE_URL:'https://www.jeycee.shop'};
 assert.deepEqual(releaseIssues(staging),[]);
 assert.deepEqual(releaseIssues(live,{production:true}),[]);
 assert.ok(releaseIssues(live).length);
 assert.ok(releaseIssues(staging,{production:true}).length);
 assert.ok(releaseIssues({}).length>=7);
 const output=releaseIssues({...staging,SMTP_PASS:env.ADMIN_PASSWORD,VITE_ADMIN_PASSWORD:env.ADMIN_PASSWORD});
 assert.equal(output.length,2);
 assert.ok(!output.join('').includes(env.ADMIN_PASSWORD));
 assert.ok(releaseIssues({...staging,SUPABASE_URL:'https://custom.example.test'}).length);
});

test('advisory requests carry no client-supplied credit or payment verification',()=>{
 const product=products.find(p=>p.key==='desarrollo-web--pro');
 const brief='Proyecto de prueba para revisar el alcance.';
 assert.equal(projectBriefContent(product,{brief}),brief);
 assert.match(projectBriefContent(product,{brief,advisoryReview:'request'}),/Pendiente de verificar/);
 assert.throws(()=>projectBriefContent(product,{brief,advisoryReview:20}),/asesoría/);
});

test('deployed policies constrain scripts and forms while retaining signed uploads',async()=>{
 const {headers}=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url)));
 const policy=headers.find(r=>r.source==='/(.*)').headers.find(h=>h.key==='Content-Security-Policy').value;
 const directives=policy.split(';').map(s=>s.trim());
 for(const rule of ["script-src 'self'","form-action 'self'","frame-ancestors 'none'","connect-src 'self' https://*.supabase.co"]){
  assert.ok(directives.includes(rule));
 }
});


test('new drafts use the original estimate once and share cent rounding with the accepted document',()=>{
 const order={kind:'order',service:'Diseño gráfico',plan:'Básico',price:'58.50'};
 const draft=newProposal(order);
 assert.equal(draft.items[0].unitPriceCents,5850);
 assert.equal(draft.title,'Diseño gráfico · Básico');
 assert.equal(newProposal({...order,plan:'Business',price:null}).items[0].unitPriceCents,0);
 assert.equal(newProposal({...order,kind:'ticket'}).items[0].unitPriceCents,0);
 for(const [subtotalCents,taxBasisPoints] of [[50,700],[500,100],[5850,700],[53100,0]]){
  const items=[{description:'Diseño',quantity:1,unitPriceCents:subtotalCents}];
  const proposal=normalizeProposal({...draft,items,taxBasisPoints,deliveryTime:'Diez días'});
  assert.equal(proposal.totalCents,proposalTotals(subtotalCents,taxBasisPoints).totalCents);
 }
 assert.equal(proposalTotals(50,700).totalCents,54);
});

test('a managed portal without storage cannot publish default prices during an interruption',async()=>{
 for(const method of ['GET','HEAD']){
  const run=makeSiteHandler({env:{PORTAL_ENABLED:'true'},template:'<!--APP_MAIN-->'});
  const res={setHeader(k,v){this[k]=v;},status(code){this.code=code;return this;},send(body){this.html=body;}};
  await run({method,query:{route:'/servicios'}},res);
  assert.equal(res.code,503);
  assert.equal(res['Retry-After'],'30');
  if(method==='GET'){
   assert.match(res.html,/Luxury in Every Detail/);
   assert.match(res.html,/wa\.me\/50760913544/);
   assert.match(res.html,/mailto:business@jeycee.shop/);
   assert.doesNotMatch(res.html,/data-catalog|SUPABASE|USD/);
  }else assert.equal(res.html,'');
 }
});
