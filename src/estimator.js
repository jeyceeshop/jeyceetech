import {esc,portalArrow} from './portal-ui.js';
import {quoteWhatsApp} from './whatsapp.js';
import {billingLabel, money} from './pricing.js';

const goals=[
 ['web','Lanzar una web','desarrollo-web'],
 ['web','Vender en línea','tiendas-online'],
 ['design','Definir mi marca','identidad-de-marca'],
 ['marketing','Atraer clientes','marketing-digital']
];

// Sólo en Servicios. El HTML y las opciones proceden de la misma publicación.
export function estimatorSection(services, products){
 const catalog=services.map(({slug,name,group,cadence})=>({
  slug,name,group,cadence,plans:products.filter(p=>p.serviceSlug===slug).map(
   ({id,tierName,price,basePrice,discount,items,exclusions})=>({id,tierName,price,basePrice,discount,items,exclusions})
  )
 }));
 return `<section class="estimate" id="cotizador" aria-labelledby="estimate-title">
  <div class="estimate-copy">
   <span class="eyebrow">COTIZADOR DE PROYECTOS</span>
   <h2 id="estimate-title">De tu idea<br><em>al plan adecuado.</em></h2>
   <p>Elige lo que quieres conseguir. Compara el alcance y la inversión antes de compartir tus datos.</p>
   <div data-config hidden>
    <fieldset><legend>01 &nbsp; ¿Qué quieres lograr?</legend><div class="estimate-goals">
     ${goals.map(([group,title,slug])=>`<button type="button" data-goal="${slug}" data-group="${group}" aria-pressed="false">${title}</button>`).join('')}
    </div></fieldset>
    <label>02 &nbsp; Servicio<select data-choice></select></label>
    <label>03 &nbsp; ¿Qué necesitas incluir?<select data-scope></select></label>
    <label>Presupuesto en USD <span data-period></span> (opcional)
     <input type="number" inputmode="decimal" data-budget min="0.01" max="1000000" step="0.01" placeholder="Sin límite definido" aria-describedby="estimate-note">
    </label>
    <small id="estimate-note">Esta cifra solo se usa aquí para comparar opciones.</small>
    <button class="estimate-jump" data-jump type="button"></button>
   </div>
  </div>
  <aside class="estimate-summary" tabindex="-1" aria-label="Estimación de tu proyecto">
   <div data-estimate><a class="text-link" href="/planes">Consultar planes y precios ↗</a></div>
   <button type="button" data-share class="estimate-share">Copiar enlace del plan</button>
   <p class="estimate-share-note" role="status" data-share-status></p>
   <p role="status" class="estimate-live"></p>
  </aside>
  <script type="application/json" data-catalog>${JSON.stringify(catalog).replace(/</g,'\\u003c')}</script>
 </section>`;
}

// Cada alcance es independiente. Un precio menor no implica entregables equivalentes.
export function recommend(plans,scope,budget){
 const priced=plans.filter(p=>Number.isFinite(p.price)).sort((a,b)=>a.price-b.price);
 const selected=plans.find(p=>p.id===scope)||priced[0]||plans[0];
 const cap=budget==null?null:Math.round(budget*100);
 const gap=selected.price===null||cap===null?null:Math.round(selected.price*100)-cap;
 const alternative=gap>0?priced.filter(p=>Math.round(p.price*100)<=cap).at(-1)??null:null;
 return {selected,gap,alternative};
}

export function initEstimator(root){
 const catalog=JSON.parse(root.querySelector('[data-catalog]').textContent);
 const find=s=>root.querySelector(s);
 const choice=find('[data-choice]'),scope=find('[data-scope]'),budget=find('[data-budget]');
 const results=find('[data-estimate]'),status=find('.estimate-live');
 const buttons=[...root.querySelectorAll('[data-goal]')];
 const params=new URLSearchParams(location.search);
 let service,sharePath;
 function showEstimate(){
  const target=find('.estimate-summary');
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
 }
 find('[data-jump]').onclick=showEstimate;
 find('[data-share]').onclick=async()=>{
  const path=sharePath;
  const confirmation=find('[data-share-status]');
  try{
   await navigator.clipboard.writeText(path);
   if(path===sharePath)confirmation.textContent='Enlace copiado sin tu presupuesto. Al abrirlo se verá el precio vigente.';
  }catch{
   if(path===sharePath)confirmation.textContent='Copia el enlace del plan '+path;
  }
 };
 function selectGoal(slug,plan=''){
  const initial=catalog.find(s=>s.slug===slug)||catalog.find(s=>s.slug===goals[0][2])||catalog[0];
  const button=buttons.find(b=>b.dataset.goal===initial.slug)||buttons.find(b=>b.dataset.group===initial.group);
  for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
  if(service?.group!==initial.group){
   choice.replaceChildren(...catalog.filter(s=>s.group===initial.group).map(s=>new Option(s.name,s.slug)));
  }
  choice.value=initial.slug;
  if(service?.cadence!==initial.cadence)budget.value='';
  service=initial;
  scope.replaceChildren(new Option('Orientarme con el precio de entrada',''),...initial.plans.map(p=>new Option(p.tierName+' · '+p.items[0],p.id)));
  if(initial.plans.some(p=>p.id===plan))scope.value=plan;
  find('[data-period]').textContent=billingLabel(initial.cadence);
  paint();
 }
 function paint(){
  const valid=budget.validity.valid;
  budget.setAttribute('aria-invalid',String(!valid));
  const {selected:p,gap,alternative}=recommend(service.plans,scope.value,valid&&budget.value?budget.valueAsNumber:null);
  const period=billingLabel(service.cadence);
  const amount=p.price===null?'A cotización':money(p.price)+' USD';
  const note=!valid?'Indica un importe positivo de hasta un millón de dólares con dos decimales como máximo.'
   :p.price===null?'Definimos el alcance y el importe contigo antes de contratar.'
   :gap===null?'':gap>0?'Supera tu presupuesto en '+money(gap/100)+'.':'Dentro de tu presupuesto.';
  sharePath=location.origin+'/servicios?'+new URLSearchParams({servicio:service.slug,nivel:p.id})+'#cotizador';
  find('[data-share-status]').textContent='';
  find('[data-jump]').textContent='Ver estimación · '+amount+' ↓';
  results.innerHTML=`<div class="estimate-head"><span class="eyebrow">${scope.value?'TU SELECCIÓN':'PLAN DE ENTRADA'}</span><span>${esc(p.tierName)}</span></div>
   <h3>${esc(service.name)}</h3>
   <div class="estimate-price">${amount}</div><small>${period}${p.discount&&p.price!==null?` · antes <del>${money(p.basePrice)}</del> · −${p.discount}% incluido`:''}</small>
   ${note?`<p class="estimate-fit">${note}</p>`:''}
   <ul>${p.items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>
   ${alternative?`<details class="estimate-compare"><summary>Comparar con ${esc(alternative.tierName)} · ${money(alternative.price)} (otro alcance)</summary>
    <p>Esta opción se ajusta a tu presupuesto e incluye lo siguiente.</p>
    <ul>${alternative.items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>
    <p>${esc(alternative.exclusions)}</p>
    <button type="button" class="estimate-alternative" data-other>Cambiar al plan ${esc(alternative.tierName)} ↗</button>
   </details>`:''}
   <details><summary>Condiciones y exclusiones</summary><p>${esc(p.exclusions)}</p></details>
   <p class="estimate-fine">Estimación orientativa. Impuestos y terceros aparte. Confirmaremos precio, alcance y plazos en tu propuesta.</p>
   <a class="button light" href="/checkout?plan=${service.slug}--${p.id}">Solicitar este plan ${portalArrow}</a>
   <div class="estimate-links"><a class="text-link" href="${quoteWhatsApp(service.name,p.tierName)}" rel="noopener noreferrer" target="_blank">Consultar por WhatsApp ${portalArrow}</a>
   <a class="text-link" href="/servicios/${service.slug}#planes-servicio">Comparar planes</a></div>`;
  status.textContent=[service.name,p.tierName,amount,period,note].join(' ');
  if(alternative)find('[data-other]').onclick=()=>{scope.value=alternative.id;paint();showEstimate();};
 }
 for(const b of buttons)b.onclick=()=>selectGoal(b.dataset.goal);
 choice.onchange=()=>selectGoal(choice.value);
 scope.onchange=paint;
 budget.oninput=paint;
 selectGoal(params.get('servicio'),params.get('nivel'));
 find('[data-config]').hidden=false;
}
