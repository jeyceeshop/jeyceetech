import './admin-impulsa.css';
import {esc,dateLabel} from './portal-ui.js';
import {initialCampaign,fields,states,phases,criteria,utmKeys,dollars} from './impulsa-data.js';
import {dashboard,exportReport} from './impulsa-report.js';

const option=(id,label,selected)=>`<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(label)}</option>`;
const options=(obj,selected)=>Object.entries(obj).map(([k,v])=>option(k,v,selected)).join('');
const time=value=>value?new Date(Date.parse(value)-18000000).toISOString().slice(0,16):'';
const readTime=value=>value?value+':00-05:00':null;
const mailStatus={pending:'Envío sin confirmar',failed:'Error de envío',sent:'Enviado'};
const consent=e=>[e.consent.email?'Correo':'',e.consent.whatsapp?'WhatsApp':''].filter(Boolean).join(' y ')||'Sin permiso';
const cents=value=>Math.round(Number(value)*100);

function editor(c){
 const phaseOptions=!c.id?{draft:phases.draft}:c.phase==='draft'?{draft:phases.draft,active:'Activar y publicar'}:{active:'Activa',paused:'Pausada',ended:'Finalizar'};
 return `<details ${!c.id?'open':''}><summary>Configuración, fechas y bases · ${phases[c.phase]}</summary>
 <form id="ia-settings"><fieldset ${c.phase==='ended'?'disabled':''}>
 <div class="ia-grid">
 <label>Nombre de la convocatoria<input name="title" value="${esc(c.title)}" minlength="4" maxlength="100" required></label>
 <label>Fondo en USD · máximo $2,000<input name="budget" type="number" min="0.01" max="2000" step="0.01" required value="${c.budget/100}"></label>
 <label>Inicio en Panamá<input type="datetime-local" name="starts" value="${time(c.starts)}"></label>
 <label>Cierre en Panamá<input type="datetime-local" name="ends" value="${time(c.ends)}"></label></div>
 <label>Bases de participación<textarea name="terms" rows="9" minlength="50" maxlength="6000" required>${esc(c.terms)}</textarea></label>
 <label>Aviso de privacidad<textarea name="privacy" rows="7" minlength="50" maxlength="6000" required>${esc(c.privacy)}</textarea></label>
 <label class="ia-check"><input type="checkbox" name="reviewed" ${c.reviewed?'checked':''}> Revisé y aprobé las bases y la privacidad para esta edición.</label>
 <label>Estado de la campaña<select name="phase">${options(phaseOptions,c.phase)}</select></label>
 ${c.phase==='ended'?'':`<button>${c.id?'Guardar configuración':'Crear borrador'}</button>`}
 </fieldset></form></details>`;
}
function awardRow(names,a={}){
 return `<div class="ia-award"><label>Servicio<select required><option value="">Selecciona</option>${options(names,a.service)}</select></label>
 <label>USD<input type="number" required min="0.01" max="2000" step="0.01" value="${a.cents?a.cents/100:''}"></label>
 <button type="button" data-remove>Quitar</button></div>`;
}
function detail(e,names,c){
 const values=[...fields.flat().map(([k,label])=>[label,k==='service'?names[e.fields.service]:e.fields[k]]),
 ['Recibida en Panamá',dateLabel(e.created)],['Bases y privacidad','Aceptadas · versión '+e.consent.version],
 ['Permiso comercial',consent(e)],...utmKeys.map(k=>[k,e.utm[k]])];
 return `<div class="ia-tools"><h2>${esc(e.code)} · ${esc(e.fields.business)}</h2><button data-close>Cerrar ficha</button></div>
 <dl class="ia-grid">${values.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v||'—')}</dd></div>`).join('')}</dl>
 <div class="ia-tools">${['email','whatsapp'].filter(k=>e.consent[k]).map(k=>`<button data-withdraw="${k}">Retirar permiso de ${k==='email'?'correo':'WhatsApp'}</button>`).join('')}</div>
 <div class="ia-tools">Confirmación por correo · ${mailStatus[e.mail]}<button data-resend>Reenviar correo</button></div>
 <div class="ia-tools">${Array.from({length:e.images},(_,i)=>`<button data-photo="${i+1}">Ver imagen ${i+1}</button>`).join('')}</div><div id="ia-photo"></div>
 <form id="ia-review">
 <label>Observaciones internas<textarea name="notes" maxlength="3000" rows="4">${esc(e.notes)}</textarea></label>
 <h3>Evaluación manual · 1 a 5</h3>
 <div class="ia-grid">${Object.entries(criteria).map(([k,v])=>`<label>${v}<select name="${k}"><option value="">Sin calificar</option>${[1,2,3,4,5].map(n=>option(n,n,e.scores[k])).join('')}</select></label>`).join('')}
 <label>Estado<select name="status">${options(states,e.status)}</select></label></div>
 <h3>Servicios asignados · ${dollars(e.amount)}</h3>
 <p>Para seleccionar o marcar como entregado, completa las tres calificaciones y asigna al menos un servicio. Para retirar la selección, quita las asignaciones.</p>
 <div id="ia-awards">${e.awards.map(a=>awardRow(names,a)).join('')}</div>
 <button type="button" data-add>Agregar servicio</button>
 <label>Constancia interna de autorización para publicar (fecha y medio)<textarea maxlength="600" rows="2" name="permission_note">${esc(e.permission_note)}</textarea></label>
 <label class="ia-check"><input type="checkbox" name="visible" ${e.visible?'checked':''} ${c.phase!=='ended'?'disabled':''}> Publicar nombre comercial y servicios con autorización expresa. Solo al finalizar.</label>
 <button>Guardar evaluación</button></form>`;
}
export async function initImpulsaAdmin(root,request){
 let current,names,entries=[],filtered=[],selected,view=0;
 const find=s=>root.querySelector(s);
 const tell=message=>{const el=find('#ia-feedback');if(el)el.textContent=message;};
 const run=async fn=>{
  if(root.getAttribute('aria-busy')==='true')return;
  root.setAttribute('aria-busy','true');
  tell('');
  try{await fn();}
  catch(error){tell(error.message);}
  finally{root.removeAttribute('aria-busy');}
 };
 root.innerHTML='<h1>Impulsa Panamá</h1><p id="ia-feedback" role="status"></p><div id="ia-body">Cargando convocatorias…</div>';
 const body=find('#ia-body');
 const ask=(op,extra={})=>request({op,campaign:current?.id,...extra});
 async function load(id){
  const {campaigns,catalog}=await request({op:'list'});
  names=catalog;
  current=campaigns.find(c=>c.id===id)||(id==='new'?initialCampaign:campaigns[0]||initialCampaign);
  const c=current;
  entries=[];selected=null;view=0;
  let visits=0;
  if(c.id){
   let batch;
   do{
    batch=await ask('page',{before:entries.at(-1)?.id});
    entries.push(...batch.entries);visits=batch.visits;
   }while(batch.entries.length===50);
  }
  const filter=(key,label,values)=>`<label>${label}<select name="${key}"><option value="">Todas las opciones</option>${options(values)}</select></label>`;
  const choices=k=>Object.fromEntries([...new Set(entries.map(e=>e.fields[k]))].sort().map(v=>[v,v]));
  body.innerHTML=`<div class="ia-tools"><label>Convocatoria<select id="ia-picker">${!c.id?option('new','Nueva convocatoria','new'):''}${campaigns.map(v=>option(v.id,v.title+' · '+phases[v.phase],c.id)).join('')}</select></label>
  <button data-new>Nueva convocatoria</button><button data-refresh>Actualizar</button>
  <a href="/impulsa?preview=${c.id||'new'}" target="_blank" rel="noopener">Vista previa guardada</a></div>
  ${c.phase==='draft'?'<p>El borrador es privado. Guarda primero, revisa la vista previa y configura las fechas antes de activar.</p>':''}
  ${editor(c)}${c.id?dashboard(entries,visits,names,c.budget):''}
  <section id="ia-detail" hidden tabindex="-1"></section>
  <h2>Postulaciones</h2><div id="ia-filters" class="ia-grid">
  <label>Buscar<input type="search" name="search" placeholder="Código, negocio, contacto…"></label>
  ${filter('province','Provincia',choices('province'))}${filter('category','Categoría',choices('category'))}
  ${filter('service','Servicio',names)}${filter('status','Estado',states)}
  ${filter('promo','Permiso comercial',{email:'Correo',whatsapp:'WhatsApp',any:'Cualquiera',none:'Ninguno'})}</div>
  <div class="ia-tools"><button data-export="xlsx">Excel</button><button data-export="csv">CSV</button><span>Descarga privada de la selección filtrada</span></div>
  <div id="ia-list"></div>`;
  find('#ia-picker').onchange=e=>run(()=>load(e.target.value));
  find('#ia-filters').oninput=()=>{view=0;renderList();};
  const settings=find('#ia-settings');
  settings.oninput=e=>{if(['terms','privacy','budget'].includes(e.target.name))settings.elements.reviewed.checked=false;};
  settings.onsubmit=e=>{
   e.preventDefault();
   const data=Object.fromEntries(new FormData(settings));
   const confirm=data.phase==='active'&&window.confirm('¿Publicar esta convocatoria con las fechas, bases y el presupuesto indicados?');
   if(data.phase==='active'&&!confirm)return;
   if(data.phase==='ended'&&!window.confirm('¿Finalizar de forma definitiva? Podrás evaluar y publicar beneficiarios.'))return;
   run(async()=>{
    const saved=await ask('save',{...data,version:c.version,confirm,reviewed:!!data.reviewed,budget:cents(data.budget),starts:readTime(data.starts),ends:readTime(data.ends)});
    await load(saved.id);tell('Convocatoria guardada.');
   });
  };
  renderList();
 }
 function renderList(){
  const {search,province,category,service,status,promo}=Object.fromEntries([...find('#ia-filters').querySelectorAll('input,select')].map(s=>[s.name,s.value]));
  filtered=entries.filter(e=>(!province||e.fields.province===province)&&(!category||e.fields.category===category)&&(!service||e.fields.service===service)&&(!status||e.status===status)
   &&(!promo||(promo==='none'||promo==='any'?(e.consent.email||e.consent.whatsapp)===(promo==='any'):e.consent[promo]))
   &&[e.code,...Object.values(e.fields)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  root.querySelectorAll('[data-export]').forEach(b=>b.disabled=!filtered.length);
  find('#ia-list').innerHTML=`<p>${filtered.length} resultados</p>`+filtered.slice(view,view+20).map(e=>`<button class="ia-entry" data-code="${e.code}">
  <span>${e.code}<strong>${esc(e.fields.business)}</strong></span><span>${esc(e.fields.province)} · ${esc(names[e.fields.service])}</span>
  <span>${states[e.status]} · ${dollars(e.amount)}</span><span>Promociones · ${consent(e)}</span></button>`).join('')+
  `<div class="ia-tools">${view?'<button data-prev>Anterior</button>':''}${view+20<filtered.length?'<button data-next>Siguiente</button>':''}</div>`;
 }
 function open(entry){
  selected=entry;
  const el=find('#ia-detail');
  el.innerHTML=detail(entry,names,current);
  el.hidden=false;el.focus();
  find('#ia-review').onsubmit=event=>{
   event.preventDefault();
   const data=Object.fromEntries(new FormData(event.target));
   const scores=Object.fromEntries(Object.keys(criteria).filter(k=>data[k]).map(k=>[k,Number(data[k])]));
   const awards=[...el.querySelectorAll('.ia-award')].map(row=>({service:row.querySelector('select').value,cents:cents(row.querySelector('input').value)}));
   const visible=!!data.visible;
   if(visible&&!window.confirm('¿Confirmas que el negocio autorizó publicar su nombre comercial y los servicios asignados?'))return;
   run(async()=>{
    await ask('review',{...data,code:entry.code,version:entry.version,scores,awards,visible,confirm:visible});
    await load(current.id);tell('Evaluación guardada.');
    open(entries.find(e=>e.code===entry.code));
   });
  };
 }
 body.onclick=event=>{
  const button=event.target.closest('button');
  if(!button||root.getAttribute('aria-busy'))return;
  const a=button.dataset;
  if(a.new!==undefined)return run(()=>load('new'));
  if(a.refresh!==undefined)return run(()=>load(current.id));
  if(a.export)return run(()=>exportReport(filtered,names,a.export));
  if(a.code)return open(entries.find(e=>e.code===a.code));
  if(a.close!==undefined){find('#ia-detail').hidden=true;find('#ia-detail').replaceChildren();return;}
  if(a.add!==undefined)find('#ia-awards').insertAdjacentHTML('beforeend',awardRow(names));
  if(a.remove!==undefined)button.closest('.ia-award').remove();
  if(a.prev!==undefined||a.next!==undefined){view+=a.prev!==undefined?-20:20;renderList();}
  if(a.photo)return run(async()=>{
   const {image}=await ask('file',{code:selected.code,position:Number(a.photo)});
   if(!image)throw Error('No se encontró la imagen.');
   const img=new Image();img.alt='Adjunto '+a.photo;img.src='data:image/jpeg;base64,'+image;
   find('#ia-photo').replaceChildren(img);
  });
  if(a.withdraw&&window.confirm('¿Registrar que la persona retiró este permiso comercial?'))return run(async()=>{
   const {code,version}=selected;
   await ask('withdraw',{code,version,channel:a.withdraw});
   await load(current.id);open(entries.find(e=>e.code===code));tell('Permiso retirado.');
  });
  if(a.resend!==undefined&&window.confirm('¿Reenviar el comprobante al correo registrado?'))run(async()=>{
   const result=await ask('resend',{code:selected.code,version:selected.version});
   selected.mail=result.mail;tell(mailStatus[result.mail]);button.previousSibling.textContent='Confirmación por correo · '+mailStatus[result.mail]+' ';
  });
 };
 await run(()=>load());
}
