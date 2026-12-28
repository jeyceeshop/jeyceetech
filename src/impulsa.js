import {services} from './catalog.js';
import {esc,portalArrow as arrow,portalRequest,dateLabel} from './portal-ui.js';
import {dollars,fields,steps,validateFields,utmKeys} from './impulsa-data.js';
import {installAntiSpam} from './antispam.js';
import {benefits,initBenefits} from './impulsa-benefits.js';
import {campaignOffer} from './impulsa-hero.js';
import './impulsa.css';

const url='https://www.jeycee.shop/impulsa';
const request=(action,body)=>portalRequest('/api/impulsa?action='+action,body?{method:'POST',body:JSON.stringify(body)}:{});
const catalogIds=services.map(s=>s.slug);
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

function clockMarkup(){
 return `<div class="imp-clock">
  <div class="imp-date"><img src="/mark.svg" width="31" height="35" alt="">
   <div><strong data-status></strong><span></span></div>
  </div>
  <div role="timer" hidden>${['Días','Horas','Min','Seg'].map(unit=>`<span><b></b><small>${unit}</small></span>`).join('')}</div>
  <a href="#bases" class="imp-link">Ver bases ${arrow}</a>
 </div>`;
}

function application(c){
 return `<section class="imp-section imp-pair" id="postular">
  <div class="imp-guide">
   <div class="imp-kicker">${esc(c.title)}</div>
   <h2>Cuéntanos<br><em>tu historia.</em></h2>
   <p>¿Apenas empiezas? También puedes participar. Ten a mano tu correo, WhatsApp y el Instagram de tu negocio.</p>
   <h3>Cómo participar</h3>
   <ol class="imp-steps">${['Registra tus datos de contacto.','Cuéntanos cómo nació tu negocio.','Elige el servicio que necesitas.','Revisa, envía y espera los resultados.'].map((s,i)=>`<li><span>0${i+1}</span>${s}</li>`).join('')}</ol>
   <div class="imp-docs">${documents(c)}</div>
  </div>
  <div id="imp-form-area"></div>
 </section>`;
}

function initiative(budget){
 return `<section class="imp-section imp-story">
  <div class="imp-pair">
   <div><div class="imp-kicker">Iniciativa benéfica</div><h2>Tu talento,<br><em>nuestro impulso.</em></h2></div>
   <div><p>Sabemos lo que cuesta dar a conocer un negocio. Por eso, desde Jey Cee queremos regalar parte de nuestro trabajo a quienes están construyendo el suyo en Panamá.</p>
   <p>Destinamos <strong>hasta ${budget} en total</strong> a servicios profesionales para varios emprendimientos. No entregamos dinero en efectivo ni exigimos compras.</p></div>
  </div>
  <div class="imp-criteria">
   <h3>¿Cómo elegimos?</h3>
   <p>Revisamos cada historia personalmente. La selección no es un sorteo.</p>
   <ol>
    <li><strong>01</strong><h4>Necesidad</h4><p>¿Qué obstáculo te impide avanzar hoy?</p></li>
    <li><strong>02</strong><h4>Viabilidad</h4><p>¿Cómo usarías el servicio en tu negocio?</p></li>
    <li><strong>03</strong><h4>Impacto</h4><p>¿Qué cambiaría para ti y tus clientes?</p></li>
   </ol>
  </div>
 </section>`;
}

function questions(){
 const share=encodeURIComponent('Conoce Jey Cee Impulsa Panamá, una iniciativa benéfica para emprendedores. '+url+'?utm_source=whatsapp');
 return `<section class="imp-section imp-pair imp-faq">
  <div><div class="imp-kicker">Antes de postular</div><h2>Preguntas<br><em>frecuentes.</em></h2>
   <a class="button light" href="#postular">Postular gratis ${arrow}</a></div>
  <div class="faq-list">${faq.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
 </section>
 <div class="imp-share"><span>¿Conoces a alguien que emprende en Panamá?</span>
 <a class="imp-link" href="https://wa.me/?text=${share}" target="_blank" rel="noopener noreferrer">Compartir por WhatsApp ${arrow}</a></div>`;
}

export function showCampaign(root,{campaign:c,now,winners=[],preview=false}){
 const budget=dollars(c.budget);
 const key={campaign:c.id,version:c.version};
 const offset=now?Date.parse(now)-Date.now():0;
 const clock=()=>Date.now()+offset;
 const starts=Date.parse(c.starts),ends=Date.parse(c.ends);
 const isOpen=()=>!preview&&c.phase==='active'&&clock()>=starts&&clock()<ends;
 if(preview)root.insertAdjacentHTML('afterbegin','<div class="imp-notice">Vista previa privada · No se admiten envíos</div>');
 root.querySelector('.imp-offer').innerHTML=campaignOffer(budget);
 root.insertAdjacentHTML('beforeend',`${clockMarkup()}
 ${winners.length?`<section class="imp-section"><h2>Emprendimientos <em>seleccionados.</em></h2><p>Publicados con autorización de cada negocio.</p>${winners.map(w=>`<p><strong>${esc(w.business)}</strong> · ${w.services.map(esc).join(', ')}</p>`).join('')}</section>`:''}
 ${benefits()}${application(c)}${initiative(budget)}${questions()}`);
 initBenefits(root);
 const area=root.querySelector('#imp-form-area'),timer=root.querySelector('[role=timer]');
 const digits=timer.querySelectorAll('b'),status=root.querySelector('[data-status]');
 const action=root.querySelector('.imp-top .button');
 const states={
  open:'Postulaciones abiertas',soon:'Próxima apertura',preview:'Vista previa',
  paused:'Convocatoria pausada',closed:'Postulaciones cerradas'
 };
 let state,interval;
 function setState(next){
  state=next;
  const open=state==='open',soon=state==='soon',canExplore=open||preview;
  status.textContent=states[state];
  timer.hidden=!open&&!soon;
  const time=soon?c.starts:c.ends;
  status.nextElementSibling.textContent=timer.hidden?'Jey Cee Impulsa Panamá':(soon?'Abre el ':'Cierra el ')+dateLabel(time)+' · Panamá';
  if(!timer.hidden)timer.setAttribute('aria-label',soon?'Tiempo hasta la apertura':'Tiempo hasta el cierre');
  const finished=!!area.querySelector('.imp-success');
  root.querySelectorAll('[data-pick],a[href="#postular"]').forEach(el=>el.hidden=finished||!canExplore);
  root.querySelector('.imp-share').hidden=!open;
  action.innerHTML=(preview?'Explorar formulario':'Postular gratis')+' '+arrow;
  if(open)request('visit',key).catch(()=>{});
  if(finished)return;
  if(canExplore)mountForm(area,key,isOpen,preview);
  else if(!area.querySelector('[aria-busy=true]')){
   const note=soon?'Podrás enviar tu historia a partir del '+dateLabel(c.starts)+' (hora de Panamá).':
    state==='paused'?'Por ahora no recibimos postulaciones. Puedes revisar las bases mientras esperamos la reapertura.':
    'Esta edición ya no recibe solicitudes. Si postulaste, conserva tu código de participación.';
   area.innerHTML=`<div class="imp-notice"><h3>${states[state]}</h3><p>${note}</p></div>`;
  }
 }
 function update(){
  const next=preview?'preview':c.phase==='paused'?'paused':isOpen()?'open':c.phase==='active'&&clock()<starts?'soon':'closed';
  if(next!==state)setState(next);
  if(timer.hidden){clearInterval(interval);return;}
  const seconds=Math.max(0,Math.ceil(((state==='soon'?starts:ends)-clock())/1000));
  const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
  digits.forEach((el,i)=>{
   const value=String(values[i]).padStart(2,'0');
   if(el.textContent!==value)el.textContent=value;
  });
 }
 update();
 if(!timer.hidden){
  interval=setInterval(()=>{if(!document.hidden)update();},1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});
 }
 function goTo(id){
  const section=root.querySelector(id);
  if(!section)return;
  if(section.tagName==='DETAILS')section.open=true;
  const target=id==='#postular'?area.querySelector('h3'):section.querySelector('summary,h2');
  if(target){if(target.tagName!=='SUMMARY')target.tabIndex=-1;target.focus({preventScroll:true});}
  (id==='#postular'?area:section).scrollIntoView({block:'start'});
 }
 root.addEventListener('click',event=>{
  const pick=event.target.closest('[data-pick]');
  if(pick){
   const select=area.querySelector('[name=service]');
   if(select){select.value=pick.dataset.pick;select.dispatchEvent(new Event('change'));}
   goTo('#postular');
  }
  const link=event.target.closest('a[href^="#"]');
  if(link&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
   event.preventDefault();
   goTo(link.hash);
  }
 });
 if(['#beneficios','#postular','#bases','#aviso'].includes(location.hash))goTo(location.hash);
}
const writingTips={
 story:'¿Qué vendes, a quién y por qué decidiste empezar?',
 challenge:'Piensa en algo que te cueste hacer hoy, como recibir pedidos o mostrar tu trabajo.',
 reason:'Cuéntanos qué has intentado y por qué este apoyo sería importante ahora.',
 impact:'¿Qué lograrías hacer por tus clientes con el servicio elegido?'
};
const autocomplete={name:'name',email:'email',phone:'tel',business:'organization',district:'address-level2',town:'address-level3',site:'url'};
function field([key,label,type,max,optional]){
 const required=optional?'':'required';
 const opts=type==='catalog'?services.map(s=>[s.slug,s.name]):Array.isArray(type)?type.map(s=>[s,s]):null;
 const placeholder={phone:'+507 6000 0000',instagram:'@tuemprendimiento',facebook:'https://',site:'https://'}[key]||'';
 const control=opts?`<select name="${key}" required><option value="">Selecciona una opción</option>${opts.map(([value,name])=>`<option value="${esc(value)}">${esc(name)}</option>`).join('')}</select>`:
  type==='textarea'?`<textarea name="${key}" rows="3" minlength="10" maxlength="${max}" required aria-describedby="hint-${key}"></textarea>`:
  `<input type="${type}" name="${key}" placeholder="${placeholder}" maxlength="${max}" autocomplete="${autocomplete[key]||'off'}" ${required}>`;
 const hint=type==='textarea'?`<small id="hint-${key}">${writingTips[key]} Mínimo 10 caracteres.</small>`:'';
 return `<label class="${type==='textarea'||type==='catalog'?'imp-wide':''}">${label}${optional?' (opcional)':''}${hint}${control}</label>`;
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
 <h3 tabindex="-1"></h3><p class="imp-choice" role="status"></p>
 ${fields.map((group,i)=>`<div data-step="${i}" class="imp-fields">${group.map(field).join('')}
 ${i===2?'<label class="imp-wide">Fotografías o logotipo (opcional)<small>Hasta 3 archivos JPG, PNG o WebP de 8 MB cada uno. Evita incluir información personal.</small><input type="file" name="photos" multiple accept="image/jpeg,image/png,image/webp"></label><button type="button" class="imp-remove" hidden>Quitar archivos</button>':''}</div>`).join('')}
 <div data-step="3"><div class="imp-review"></div>
 <div class="imp-terms"><a href="#bases">Leer bases</a><a href="#aviso">Leer aviso de privacidad</a></div>
 ${[['terms','Acepto las bases de participación.'],['privacy','Acepto el aviso de privacidad.'],['promoEmail','Deseo recibir promociones por correo electrónico (opcional).'],['promoPhone','Deseo recibir promociones por WhatsApp (opcional).']].map(([name,label],i)=>`<label class="imp-check"><input type="checkbox" name="${name}" ${i<2?'required':''}>${label}</label>`).join('')}
 <button type="submit" class="button light" ${preview?'disabled':''}>Enviar mi postulación ${arrow}</button></div>
 <p role="alert"></p><div class="imp-actions"><button type="button" class="imp-link">Volver</button><button type="button" class="button light">Continuar ${arrow}</button></div>
 <p class="imp-note">${preview?'Esta vista previa no permite enviar datos.':'Participación gratuita · Sin obligación de compra'}</p>
 </form>`;
 const form=area.querySelector('form'),controls=form.elements;
 const heading=form.querySelector('h3'),error=form.querySelector('[role=alert]');
 const [back,next]=form.querySelectorAll('.imp-actions button'),send=form.querySelector('[type=submit]');
 let step=0,guard,sending=false;
 const remove=form.querySelector('.imp-remove');
 controls.photos.onchange=()=>{remove.hidden=!controls.photos.files.length;};
 remove.onclick=()=>{controls.photos.value='';remove.hidden=true;controls.photos.focus();};
 function selected(){
  form.querySelector('.imp-choice').textContent=controls.service.value&&step!==2?'Servicio elegido · '+controls.service.selectedOptions[0].textContent:'';
  if(step===3)review();
 }
 controls.service.onchange=selected;
 const read=()=>Object.fromEntries(new FormData(form));
 function review(){
  const data=read(),photos=[...controls.photos.files].map(f=>f.name);
  const row=(label,value)=>`<div><dt>${label}</dt><dd>${esc(value||'—')}</dd></div>`;
  form.querySelector('.imp-review').innerHTML=fields.map((group,i)=>`
   <div class="imp-review-title"><h4>${steps[i]}</h4><button type="button" data-edit="${i}" aria-label="Editar ${steps[i]}">Editar</button></div>
   <dl class="imp-summary">${group.map(([k,label])=>row(label,k==='service'?controls.service.selectedOptions[0].textContent:data[k])).join('')}
   ${i===2?row('Imágenes',photos.join(', ')||'Ninguna'):''}</dl>`).join('');
 }
 form.querySelector('.imp-review').onclick=event=>{
  const edit=event.target.closest('[data-edit]');
  if(!edit||sending)return;
  step=Number(edit.dataset.edit);
  paint();
 };
 function paint(focus=true){
  error.textContent='';
  heading.textContent=steps[step];
  form.querySelector('.imp-meter span').textContent='Paso '+(step+1)+' de 4';
  form.querySelector('progress').value=step+1;
  form.querySelectorAll('[data-step]').forEach((panel,i)=>panel.hidden=i!==step);
  back.hidden=!step;next.hidden=step===3;
  selected();
  if(step===3){
   if(!preview&&!guard){
    guard=installAntiSpam(form,{requireServer:true,refresh:()=>request('challenge')});
    guard.renew();
   }
  }
  if(focus){
   heading.focus({preventScroll:true});
   area.scrollIntoView({block:'start'});
  }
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
