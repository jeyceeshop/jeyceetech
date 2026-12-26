import {services} from './catalog.js';
import {offerFor,priceLabel} from './pricing.js';
import {esc,portalArrow as arrow,portalRequest,dateLabel} from './portal-ui.js';
import {dollars,fields,steps,validateFields,utmKeys} from './impulsa-data.js';
import {installAntiSpam} from './antispam.js';
import './impulsa.css';

const url='https://www.jeycee.shop/impulsa';
const request=(action,body)=>portalRequest('/api/impulsa?action='+action,body?{method:'POST',body:JSON.stringify(body)}:{});
const icons=[
 'M4 19h16M5 16v-6l7-6 7 6v6M10 19v-6h4v6',
 'M4 4h16v13H9l-5 4zM8 9h8M8 13h5',
 'M3 7h18v14H3zM8 7V3h8v4M3 12h18M10 12v2h4v-2',
 'M3 5h18v14H3zM3 6l9 7 9-7'
];
function heroArt(){
 const lines=Array.from({length:34},(_,i)=>`<path d="M-35 ${390+i*5} C130 ${70+i*10} 287 ${690-i*8} 635 ${148+i*8}"/>`).join('');
 return `<svg viewBox="0 0 600 540" class="imp-art" aria-hidden="true">
 <defs>
 <linearGradient id="fold" x2=".3" y2="1"><stop stop-color="#fff2de"/><stop offset=".55" stop-color="#ffc094"/><stop offset="1" stop-color="#ae5a31"/></linearGradient>
 <linearGradient id="wing" x2="1" y2=".5"><stop stop-color="#9f4927"/><stop offset=".54" stop-color="#f7ab78"/><stop offset="1" stop-color="#fff0d8"/></linearGradient>
 <radialGradient id="sun"><stop stop-color="#bb613b" stop-opacity=".58"/><stop offset="1" stop-color="#ad5729" stop-opacity="0"/></radialGradient>
 </defs>
 <circle cx="310" cy="256" r="266" fill="url(#sun)"/>
 <g fill="none" stroke="#efa876" stroke-width=".85">
 <circle cx="302" cy="263" r="221" opacity=".38"/><circle cx="302" cy="263" r="202" stroke-dasharray="1 8"/>
 <g opacity=".4">${lines}</g>
 <path stroke-dasharray="6 8" d="M40 473Q213 407 195 342C180 290 90 357 164 373Q199 384 239 324"/></g>
 <g fill="#ffe3c5"><circle cx="120" cy="138" r="5"/><circle cx="471" cy="405" r="5"/><path d="M304 57q0 39 29 39-29 0-29 39 0-39-29-39 29 0 29-39M530 209q0 24 18 24-18 0-18 24 0-24-18-24 18 0 18-24"/></g>
 <g class="imp-plane"><path fill="url(#fold)" d="M46 216 538 76 212 272Z"/>
 <path fill="#853d26" d="M212 272 538 76 239 374Z"/><path fill="url(#wing)" d="M239 374 265 289 365 319Z"/>
 <path fill="url(#fold)" d="M265 289 538 76 435 377Z"/><path d="M46 216 538 76 265 289 435 377" fill="none" stroke="#fff0d9" stroke-width="1.8"/>
 <path d="M51 0c0 25 7 37 29 50H65L57 40v34l16-18h27C74 58 55 77 51 112V0ZM45 19C44 32 32 44 21 50h13l5-6v24L26 56H0c25 2 40 17 45 35V19Z" fill="#69351f" transform="translate(413 244) rotate(24) scale(.64) translate(-50 -56)"/></g></svg>`;
}
const catalogIds=services.map(s=>s.slug);
function card(s){
 return `<article class="imp-service"><span>${esc(priceLabel(offerFor(s.slug,'basico').price,s.cadence))} · Básico</span>
 <h3>${esc(s.name)}</h3><p>${esc(s.short)}</p><details><summary>Ver alcance</summary><p>${esc(s.definition||s.description)}</p><a href="/servicios/${s.slug}">Consultar planes ${arrow}</a></details>
 <button type="button" data-pick="${s.slug}">Elegir servicio ${arrow}</button></article>`;
}
function benefits(){
 const top=['desarrollo-web','identidad-de-marca','branding-estrategico','diseno-grafico','manual-de-marca','marketing-digital'];
 return `<section id="beneficios"><span class="eyebrow">Beneficios / Catálogo de Jey Cee</span>
 <h2>¿Qué necesita <em>tu negocio?</em></h2>
 <p>Elige una especialidad. Para un logotipo, consulta Identidad de marca. Los precios son referencias del catálogo. El servicio que te asignemos será gratuito.</p>
 <div class="imp-grid">${top.map(id=>card(services.find(s=>s.slug===id))).join('')}</div>
 <details class="imp-more"><summary>Explorar los demás servicios (${services.length-top.length})</summary>
 <div class="imp-grid">${services.filter(s=>!top.includes(s.slug)).map(card).join('')}</div></details></section>`;
}
const faq=[
 ['¿Tiene algún costo participar?','La postulación es gratuita y no hay obligación de compra.'],
 ['¿Quiénes pueden postularse?','Emprendimientos que operan o están empezando en Panamá y cumplen las bases de esta convocatoria.'],
 ['¿Cuántos emprendimientos serán seleccionados?','El número depende del alcance y valor de los servicios que se asignen a cada negocio dentro del fondo disponible.'],
 ['¿Cómo se elegirán los beneficiarios?','El equipo evalúa manualmente la necesidad que explicas, la viabilidad del servicio y su impacto esperado. No hay sorteo.'],
 ['¿Puedo participar si apenas estoy comenzando?','Sí. Cuéntanos qué ofreces, a quién quieres llegar y qué te hace falta para empezar.'],
 ['¿Se entrega dinero en efectivo?','El apoyo cubre servicios profesionales de Jey Cee. No hay transferencias ni canjes en efectivo.'],
 ['¿Cuándo se anunciarán los resultados?','Al terminar la evaluación contactaremos a los seleccionados directamente. Aquí publicaremos los negocios que den su autorización.'],
 ['¿Qué sucede si no soy seleccionado?','Tu participación termina sin cargos ni compromisos. Puedes participar en una futura convocatoria según sus bases.'],
 ['¿Qué gastos adicionales cubre cada servicio?','Confirmaremos el alcance por escrito. Dominios, alojamiento, licencias, impresión y publicidad externa quedan fuera salvo que el acuerdo indique lo contrario.']
];
function documents(c){
 return `<details id="bases"><summary>Bases de participación</summary><p>${esc(c.terms)}</p></details>
 <details id="aviso"><summary>Aviso de privacidad</summary><p>${esc(c.privacy)}</p></details>`;
}
export function showCampaign(root,{campaign:c,now,winners=[],preview=false}){
 const budget=dollars(c.budget);
 const key={campaign:c.id,version:c.version};
 const offset=Date.parse(now||new Date().toISOString())-Date.now();
 const clock=()=>Date.now()+offset;
 const starts=Date.parse(c.starts),ends=Date.parse(c.ends);
 const isOpen=()=>!preview&&c.phase==='active'&&clock()>=starts&&clock()<ends;
 root.innerHTML=`${preview?'<div class="imp-notice">Vista previa privada · No se admiten envíos</div>':''}
 <div class="imp-top"><div><span class="eyebrow">Iniciativa para emprendedores / Panamá</span>
 <h1>Jey Cee<br>Impulsa <em>Panamá</em></h1>
 <h2>${budget} en servicios digitales para impulsar el talento panameño.</h2>
 <p>Queremos transformar emprendimientos panameños a través del diseño, la tecnología y la estrategia digital. Postula tu negocio y participa por la oportunidad de recibir nuestros servicios profesionales completamente gratis.</p>
 <div class="imp-actions"><a class="button light" href="#postular">Postular mi emprendimiento ${arrow}</a><a href="#beneficios">Conocer los beneficios ↓</a></div></div>
 <div>${heroArt()}<div class="imp-clock"></div></div></div>
 <section class="imp-story"><div><span class="eyebrow">El compromiso de Jey Cee</span><h2>Tu talento,<br><em>nuestro impulso.</em></h2></div>
 <div><p>Detrás de cada negocio hay un oficio, una idea y personas que apuestan por ella. Como agencia panameña queremos que más emprendedores puedan presentar su trabajo, llegar a nuevos clientes y crecer con una identidad propia.</p>
 <p><strong>Hasta ${budget} en total</strong> en servicios profesionales, distribuidos entre varios emprendimientos según sus necesidades. No se entrega dinero en efectivo.</p></div></section>
 ${benefits()}
 <section><span class="eyebrow">Participación gratuita · Sin obligación de compra</span><h2>Cómo <em>participar.</em></h2>
 <ol class="imp-steps">${['Registra tu emprendimiento.','Cuéntanos tu historia.','Selecciona el servicio que necesitas.','Espera los resultados de la convocatoria.'].map((s,i)=>`<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg><small>0${i+1}</small>${s}</li>`).join('')}</ol></section>
 ${winners.length?`<section><h2>Emprendimientos <em>seleccionados.</em></h2><p>Publicados con autorización de cada negocio.</p>${winners.map(w=>`<p><strong>${esc(w.business)}</strong> · ${w.services.map(esc).join(', ')}</p>`).join('')}</section>`:''}
 <section id="postular"><span class="eyebrow">${esc(c.title)}</span><h2>Cuéntanos <em>tu historia.</em></h2>
 <div class="imp-docs">${documents(c)}</div><div id="imp-form-area"></div></section>
 <section><h2>Preguntas <em>frecuentes.</em></h2><div class="faq-list">${faq.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>`;
 const area=root.querySelector('#imp-form-area'),timer=root.querySelector('.imp-clock');
 let opened=false,visited=false;
 function update(){
  const open=isOpen(),soon=c.phase==='active'&&clock()<starts;
  const message=preview?'Vista previa':c.phase==='paused'?'Convocatoria pausada':soon?'Apertura de postulaciones':open?'Cierre de postulaciones':'Postulaciones cerradas';
  if(open||soon){
   if(open&&!opened)root.querySelector('a[href="#postular"]').innerHTML='Postular mi emprendimiento '+arrow;
   const seconds=Math.max(0,Math.ceil(((soon?starts:ends)-clock())/1000));
   const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
   timer.innerHTML=`<b>${message}</b><div role="timer">${values.map((n,i)=>`<span>${String(n).padStart(2,'0')}<small>${['Días','Horas','Min','Seg'][i]}</small></span>`).join('')}</div><small>${dateLabel(soon?c.starts:c.ends)} · Panamá</small>`;
  }else timer.textContent=message;
  if(open&&!visited){visited=true;request('visit',key).catch(()=>{});}
  if(!opened&&(open||preview)){
   opened=true;
   mountForm(area,key,isOpen,preview);
  }else if(!open&&!preview&&!area.querySelector('.imp-success,[aria-busy=true]')){
   if(!area.querySelector('.imp-notice'))area.innerHTML='<p class="imp-notice"></p>';
   area.firstChild.textContent=message+(soon?' · '+dateLabel(c.starts)+' (Panamá)':'');
   opened=false;
  }
  const finished=!!area.querySelector('.imp-success');
  root.querySelectorAll('[data-pick]').forEach(b=>b.hidden=finished||(!open&&!preview));
  const action=root.querySelector('a[href="#postular"]');
  action.hidden=finished;
  if(!open&&!preview)action.textContent='Consultar convocatoria';
 }
 update();
 if(c.phase==='active'&&!preview){
  const ticker=setInterval(()=>{update();if(clock()>=ends)clearInterval(ticker);},1000);
 }
 root.addEventListener('click',event=>{
  const id=event.target.closest('[data-pick]')?.dataset.pick;
  if(!id)return;
  const select=area.querySelector('[name=service]');
  if(select){select.value=id;select.dispatchEvent(new Event('change'));}
  root.querySelector('#postular').scrollIntoView();
 });
}

function field([key,label,type,max,optional]){
 const required=optional?'':'required';
 const opts=type==='catalog'?services.map(s=>[s.slug,s.name]):Array.isArray(type)?type.map(s=>[s,s]):null;
 const placeholder={phone:'+507 6000 0000',instagram:'@tuemprendimiento',facebook:'https://',site:'https://'}[key]||'';
 const control=opts?`<select name="${key}" required><option value="">Selecciona una opción</option>${opts.map(([value,name])=>`<option value="${esc(value)}">${esc(name)}</option>`).join('')}</select>`:
  type==='textarea'?`<textarea name="${key}" rows="4" minlength="10" maxlength="${max}" required></textarea>`:
  `<input type="${type}" name="${key}" placeholder="${placeholder}" maxlength="${max}" ${required}>`;
 return `<label class="${type==='textarea'||type==='catalog'?'imp-wide':''}">${label}${optional?' (opcional)':''}${control}</label>`;
}
function success(area,{code,mail}){
 const share=encodeURIComponent(url),title='Jey Cee Impulsa Panamá';
 area.innerHTML=`<div class="imp-success" tabindex="-1"><h3>¡Tu emprendimiento ha sido postulado exitosamente!</h3>
 <p>Guarda tu código de participación</p><strong>${esc(code)}</strong>
 <p>${mail==='sent'?'Enviamos la confirmación a tu correo.':'Tu registro está guardado. No pudimos confirmar el envío del correo. Conserva tu código.'}</p>
 <h4>Comparte la convocatoria</h4><div class="imp-actions">
 <a href="https://wa.me/?text=${encodeURIComponent(title+' '+url+'?utm_source=whatsapp')}" target="_blank" rel="noopener noreferrer">WhatsApp ${arrow}</a>
 <a href="https://www.facebook.com/sharer/sharer.php?u=${share}%3Futm_source%3Dfacebook" target="_blank" rel="noopener noreferrer">Facebook ${arrow}</a>
 <a href="https://www.linkedin.com/sharing/share-offsite/?url=${share}%3Futm_source%3Dlinkedin" target="_blank" rel="noopener noreferrer">LinkedIn ${arrow}</a>
 ${navigator.share?'<button type="button">Compartir</button>':''}</div></div>`;
 area.querySelector('button')?.addEventListener('click',()=>navigator.share({title,url}).catch(()=>{}));
 area.firstChild.focus();
}
async function compress(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('Cada imagen debe ser JPG, PNG o WebP y pesar hasta 8 MB.');
 const source=await createImageBitmap(file,{resizeQuality:'high'});
 const scale=Math.min(1,1440/Math.max(source.width,source.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(source.width*scale));
 canvas.height=Math.max(1,Math.round(source.height*scale));
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(source,0,0,canvas.width,canvas.height);
 source.close();
 for(const quality of [.86,.72,.55]){
  const output=canvas.toDataURL('image/jpeg',quality).split(',')[1];
  if(output.length<=1200000)return output;
 }
 throw Error('Elige una imagen más pequeña.');
}
function mountForm(area,key,isOpen,preview){
 const params=new URLSearchParams(location.search);
 const utm=Object.fromEntries(utmKeys.map(k=>[k,(params.get(k)||'').slice(0,100)]));
 area.innerHTML=`<form class="imp-form" data-portal-form novalidate>
 <div class="imp-meter"><span></span><progress value="1" max="4" aria-label="Progreso de postulación"></progress></div>
 <h3 tabindex="-1"></h3><p class="imp-choice"></p>
 ${fields.map((group,i)=>`<div data-step="${i}" class="imp-fields">${group.map(field).join('')}
 ${i===2?'<label class="imp-wide">Fotografías o logotipo (opcional) · Hasta 3 JPG, PNG o WebP de 8 MB cada uno<input type="file" name="photos" multiple accept="image/jpeg,image/png,image/webp"></label>':''}</div>`).join('')}
 <div data-step="3"><dl class="imp-summary"></dl>
 ${[['terms','Acepto las bases de participación.'],['privacy','Acepto el aviso de privacidad.'],['promoEmail','Deseo recibir promociones por correo electrónico (opcional).'],['promoPhone','Deseo recibir promociones por WhatsApp (opcional).']].map(([name,label],i)=>`<label class="imp-check"><input type="checkbox" name="${name}" ${i<2?'required':''}>${label}</label>`).join('')}
 <button type="submit" class="button light" ${preview?'disabled':''}>Enviar mi postulación ${arrow}</button></div>
 <p role="alert"></p><div class="imp-actions"><button type="button" class="button outline">Volver</button><button type="button" class="button light">Continuar ${arrow}</button></div>
 </form>`;
 const form=area.querySelector('form'),controls=form.elements;
 const heading=form.querySelector('h3'),error=form.querySelector('[role=alert]');
 const [back,next]=form.querySelectorAll('.imp-actions button'),send=form.querySelector('[type=submit]');
 let step=0,guard,sending=false;
 function selected(){
  form.querySelector('.imp-choice').textContent=controls.service.value?'Servicio elegido · '+controls.service.selectedOptions[0].textContent:'';
 }
 controls.service.onchange=selected;
 const read=()=>Object.fromEntries(new FormData(form));
 function paint(focus=true){
  error.textContent='';
  heading.textContent=steps[step];
  form.querySelector('.imp-meter span').textContent='Paso '+(step+1)+' de 4';
  form.querySelector('progress').value=step+1;
  form.querySelectorAll('[data-step]').forEach((panel,i)=>panel.hidden=i!==step);
  back.hidden=!step;next.hidden=step===3;
  if(step===3){
   const data=read(),photos=[...controls.photos.files].map(f=>f.name);
   form.querySelector('dl').innerHTML=fields.flat().map(([k,label])=>`<div><dt>${label}</dt><dd>${esc(k==='service'?controls.service.selectedOptions[0].textContent:data[k]||'—')}</dd></div>`).join('')+'<div><dt>Imágenes</dt><dd>'+esc(photos.join(', ')||'Ninguna')+'</dd></div>';
   if(!preview&&!guard){
    guard=installAntiSpam(form,{requireServer:true,refresh:()=>request('challenge')});
    guard.renew();
   }
  }
  if(focus)heading.focus();
 }
 back.onclick=()=>{step--;paint();};
 next.onclick=()=>{
  error.textContent='';
  for(const input of form.querySelectorAll('[data-step="'+step+'"] input,[data-step="'+step+'"] textarea,[data-step="'+step+'"] select')){
   if(!input.reportValidity())return;
  }
  try{
   validateFields(read(),catalogIds,[fields[step]]);
   if(step===2&&[...controls.photos.files].some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024))throw Error('Cada archivo debe ser JPG, PNG o WebP de hasta 8 MB.');
   if(step===2&&controls.photos.files.length>3)throw Error('Elige como máximo tres imágenes.');
   step++;paint();
  }catch(err){error.textContent=err.message;controls[err.field]?.focus();}
 };
 form.onkeydown=e=>{if(e.key==='Enter'&&step<3&&e.target.tagName==='INPUT'){e.preventDefault();next.click();}};
 form.onsubmit=async event=>{
  event.preventDefault();
  if(step!==3||preview||sending||!isOpen())return;
  for(const input of form.querySelectorAll('[data-step="3"] input'))if(!input.reportValidity())return;
  sending=back.disabled=send.disabled=true;
  form.setAttribute('aria-busy','true');
  error.textContent='Enviando tu postulación…';
  try{
   const data=read(),files=[];
   const values=validateFields(data,catalogIds);
   for(const photo of controls.photos.files)files.push(await compress(photo));
   const consent={terms:controls.terms.checked,privacy:controls.privacy.checked,email:controls.promoEmail.checked,whatsapp:controls.promoPhone.checked};
   const result=await request('apply',{...key,fields:values,files,consent,utm,antispam:guard.payload(),website:data.website});
   success(area,result);
   area.closest('#impulsa').querySelectorAll('[data-pick],a[href="#postular"]').forEach(b=>b.hidden=true);
  }catch(err){
   error.textContent=err.message;
   form.removeAttribute('aria-busy');
   sending=back.disabled=send.disabled=false;
   guard.renew();
  }
 };
 paint(false);
}
