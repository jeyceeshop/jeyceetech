import {services} from './catalog.js';
import {offerFor,priceLabel} from './pricing.js';
import {esc,portalArrow as arrow} from './portal-ui.js';

const disciplines=[
 {id:'web',label:'Web y tecnología',first:['desarrollo-web','tiendas-online','landing-pages'],
  image:'marea',name:'MAREA',alt:'Diseño de una web de arquitectura en un portátil'},
 {id:'design',label:'Diseño y marca',first:['identidad-de-marca','diseno-grafico','branding-estrategico'],
  image:'savie',name:'SAVIE',alt:'Aplicación de una identidad visual en una línea de cosmética'},
 {id:'marketing',label:'Marketing',first:['marketing-digital','redes-sociales','seo'],
  image:'brasa',name:'BRASA',alt:'Contenido digital para un restaurante'}
];

function serviceRow(service,open){
 const {slug,name,cadence,description,definition,short}=service;
 const price=priceLabel(offerFor(slug,'basico').price,cadence);
 return `<details class="imp-service" name="imp-${service.group}" ${open?'open':''}>
  <summary>${esc(name)}</summary><div>
   <p>${esc(short)}</p>
   <small>Referencia del plan Básico · ${esc(price)}</small>
   <div class="imp-actions">
    <button class="imp-link" type="button" data-pick="${slug}" aria-label="Elegir este servicio, ${esc(name)}">Elegir este servicio ${arrow}</button>
    <a href="/servicios/${slug}" target="_blank" rel="noopener" aria-label="Ver alcance de ${esc(name)} en otra pestaña">Ver alcance ${arrow}</a>
   </div>
   <p class="imp-scope">${esc(definition||description)}</p>
  </div></details>`;
}

function examples(group,i){
 const all=services.filter(s=>s.group===group.id);
 const top=group.first.map(slug=>all.find(s=>s.slug===slug)).filter(Boolean);
 const others=all.filter(s=>!top.includes(s));
 return `<div class="imp-examples" id="imp-${group.id}" ${i?'hidden':''}>
  <figure><img src="/portfolio/${group.image}-768.webp" width="768" height="512" loading="lazy" alt="${group.alt}">
   <figcaption>${group.name} <span>Ejemplo conceptual de Jey Cee</span></figcaption>
  </figure>
  <div class="imp-list">
   ${top.map((s,index)=>serviceRow(s,index===0)).join('')}
   ${others.length?`<details class="imp-more"><summary>Otros servicios de ${group.label.toLowerCase()} (${others.length})</summary>
    ${others.map(s=>serviceRow(s,false)).join('')}</details>`:''}
  </div>
 </div>`;
}

export function benefits(){
 return `<section id="beneficios" class="imp-section">
  <div class="imp-pair">
   <div><div class="imp-kicker">Beneficios</div><h2>¿Qué necesita<br><em>tu negocio?</em></h2></div>
   <p>Elige el servicio que más te ayudaría a crecer. Si buscas un logotipo, explora Diseño y marca. Los precios son de referencia. <strong>Si te seleccionamos, el servicio asignado es gratis.</strong></p>
  </div>
  <div class="imp-categories" role="group" aria-label="Explorar servicios por categoría">
   ${disciplines.map((g,i)=>`<button type="button" aria-pressed="${!i}" aria-controls="imp-${g.id}"><span>0${i+1}</span> ${g.label}</button>`).join('')}
  </div>
  ${disciplines.map(examples).join('')}
 </section>`;
}

export function initBenefits(root){
 const filters=root.querySelectorAll('.imp-categories button');
 for(const button of filters)button.onclick=()=>{
  for(const item of filters){
   item.setAttribute('aria-pressed',String(button===item));
   root.querySelector('#'+item.getAttribute('aria-controls')).hidden=button!==item;
  }
 };
}
