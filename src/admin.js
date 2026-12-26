import {initSales} from './sales.js';
import {salesAccess} from './sales-data.js';
import {initAdminFinance} from './admin-finance.js';
import {initAdminAgenda} from './admin-agenda.js';
import {initContentEditor} from './admin-content.js';
import {initStaffSetup,initStaffPanel} from './admin-staff.js';
import {canAccess} from './staff-permissions.js';
import {initAdminQuotes} from './admin-quotes.js';
import {portalRequest,esc,badge,dateLabel,messageCards,portalArrow} from './portal-ui.js';
import {serviceStatuses} from './portal-data.js';

async function api(action,params={},data){
 try{
  return await portalRequest('/api/admin?'+new URLSearchParams({action,...params}),data?{method:'POST',body:JSON.stringify(data)}:{});
 }catch(error){
  if(error.status===401&&action!=='session'&&action!=='login'){
   const app=document.getElementById('admin-app');
   if(app?.querySelector('.admin-shell')){
    app.innerHTML='<section class="panel"><h1>Sesión finalizada</h1><p role="alert">Vuelve a entrar para consultar la información del equipo.</p><a class="button light" href="/admin">Iniciar sesión</a></section>';
    app.querySelector('a').focus();
   }
  }
  throw error;
 }
}
const workspaceViews=[['requests','Solicitudes'],['sales','Comercial'],['agenda','Agenda y tareas'],['finance','Mis ganancias'],['impulsa','Impulsa Panamá'],['content','Contenido'],['staff','Equipo']];
const statusOptions=selected=>serviceStatuses.map(({id,label})=>`<option value="${id}" ${id===selected?'selected':''}>${label}</option>`).join('');
const emptyDetail='<div class="admin-detail-empty"><h2>Selecciona una solicitud</h2><p>Abre un pedido o ticket de la bandeja para ver su información, responder o preparar una propuesta.</p></div>';

function workspace(demo,profile,views){
 return `<div class="admin-shell">
  <aside class="admin-rail" aria-label="Espacio de trabajo">
   <div class="admin-rail-nav" role="group" aria-label="Secciones de administración">
    ${views.map(([id,label],index)=>`<button type="button" class="admin-nav-item" id="tab-${id}" aria-pressed="${index===0}" aria-controls="admin-${id}-panel">${label}</button>`).join('')}
   </div>
   <div class="admin-rail-actions">
    ${profile?`<div class="admin-profile"><strong>${esc(profile.name)}</strong><span>${esc(profile.title)}</span></div>`:'<button type="button" class="portal-small-button" id="admin-signature-open">Configurar firma</button>'}
    ${demo?'':'<button type="button" class="portal-small-button" id="admin-logout">Cerrar sesión</button>'}
   </div>
  </aside>
  <div class="admin-canvas">
   <p id="admin-status-message" role="status"></p>
   <section id="admin-requests-panel" aria-labelledby="admin-requests-title" hidden>
    <div class="admin-page-heading">
     <div><h1 id="admin-requests-title">Solicitudes</h1><p>Gestiona pedidos, tickets y propuestas del equipo.</p></div>
     <button type="button" class="portal-small-button" id="admin-refresh">Actualizar bandeja</button>
    </div>
    <div class="portal-metrics" id="admin-metrics" aria-label="Resumen de solicitudes"></div>
    <div class="admin-workspace">
     <section class="admin-inbox" aria-labelledby="admin-inbox-title">
      <div class="admin-inbox-heading"><h2 id="admin-inbox-title">Bandeja</h2><span id="admin-page"></span></div>
      <div class="admin-detail-tabs admin-inbox-tabs" id="admin-inbox-tabs" role="group" aria-label="Vista de solicitudes" hidden>
       <button type="button" id="admin-inbox-active" aria-pressed="true">En bandeja</button>
       <button type="button" id="admin-inbox-archived" aria-pressed="false">Archivadas</button>
      </div>
      <form class="admin-filters" id="admin-search" data-portal-form>
       <label class="admin-search-field">Buscar<input name="search" type="search" placeholder="Referencia, cliente o servicio" maxlength="80"></label>
       <button type="submit" class="portal-small-button">Buscar</button>
       <label>Tipo<select id="admin-kind"><option value="">Todos</option><option value="order">Pedidos</option><option value="ticket">Tickets</option></select></label>
       <label>Estado<select id="admin-status"><option value="">Todos los estados</option>${statusOptions('')}</select></label>
      </form>
      <div id="admin-list"></div>
      <div class="admin-pagination">
       <button type="button" id="admin-previous" class="portal-small-button" disabled>Anterior</button>
       <button type="button" id="admin-next" class="portal-small-button" disabled>Siguiente</button>
      </div>
     </section>
     <section id="admin-detail" class="admin-detail panel" tabindex="-1" aria-label="Detalle de la solicitud">
      ${emptyDetail}
     </section>
    </div>
   </section>
   <section id="admin-sales-panel" aria-label="Seguimiento comercial" hidden></section>
   <section id="admin-agenda-panel" class="panel" hidden></section>
   <section id="admin-finance-panel" class="panel" hidden></section>
   <section id="admin-impulsa-panel" class="panel" hidden></section>
   <section id="admin-content-panel" class="panel" hidden></section>
   <section id="admin-staff-panel" class="panel" hidden></section>
  </div>
  ${profile?'':`<dialog id="admin-signature" class="panel admin-signature-dialog" aria-labelledby="admin-signature-title">
   <form id="admin-signature-form" data-portal-form>
    <h2 id="admin-signature-title">Firma de atención</h2>
    <p>Este nombre y cargo acompañan tus respuestas y actualizaciones para el cliente. El acceso usa la contraseña del equipo.</p>
    <label>Nombre<input id="admin-staff-name" name="staffName" required minlength="2" maxlength="80" autocomplete="name"></label>
    <label>Cargo<input id="admin-staff-role" name="staffRole" required minlength="2" maxlength="100" placeholder="Ej.: Especialista de soporte"></label>
    <p role="status" id="admin-signature-status"></p>
    <div class="admin-signature-actions">
     <button type="submit" class="button light">Guardar firma</button>
     <button type="button" class="portal-small-button" id="admin-signature-cancel">Cancelar</button>
    </div>
   </form>
  </dialog>`}
 </div>`;
}

function inboxEntry(entry,selected){
 const active=selected===entry.reference;
 return `<button type="button" class="admin-entry${active?' is-selected':''}" aria-pressed="${active}" data-reference="${esc(entry.reference)}">
  <span class="admin-entry-top"><span>${entry.kind==='order'?'Pedido':'Ticket'} · ${esc(entry.reference)}</span><span>${dateLabel(entry.archived_at||entry.updated_at)}</span></span>
  <b>${esc(entry.name)}</b><span>${esc(entry.service)}${entry.plan?' · '+esc(entry.plan):''}</span>
  ${badge(entry.status)}
  ${entry.mail_status==='failed'?'<small class="portal-warning">La notificación inicial por correo no pudo confirmarse.</small>':''}
 </button>`;
}

function requestDetail(entry,messages,allowQuotes){
 const phone=String(entry.phone||'').replace(/\D/g,'');
 const views=[['summary','Información'],['thread','Conversación']];
 if(allowQuotes)views.push(['quotes','Propuestas']);
 const facts=[
  ['Correo',entry.email?`<a href="mailto:${esc(entry.email)}">${esc(entry.email)}</a>`:'Sin correo'],
  ['Teléfono',esc(entry.phone)||'Sin teléfono'],
  ['Empresa',esc(entry.company)||'Sin empresa'],
  ['Responsable',esc(entry.assignee)||'Sin asignar']
 ];
 if(entry.project_ref)facts.push(['Proyecto referido',esc(entry.project_ref)]);
 if(entry.due_date)facts.push(['Fecha objetivo',dateLabel(entry.due_date)]);
 if(entry.archived_at)facts.push(['Archivada',dateLabel(entry.archived_at)]);
 facts.push(['Base estimada',entry.price===null?'A cotización':'$'+Number(entry.price).toFixed(2)+' USD'+(entry.coupon?' · '+esc(entry.coupon):'')],['Creado',dateLabel(entry.created_at)]);
 return `<div class="admin-detail-head">
  <div><p class="admin-record-ref">${entry.kind==='order'?'Pedido':'Ticket'} · ${esc(entry.reference)}</p><h2>${esc(entry.name)}</h2>
  <p class="admin-service">${esc(entry.service)}${entry.plan?' · '+esc(entry.plan):''}</p></div>
  <div class="admin-request-actions">
   ${badge(entry.status)}
   ${Object.hasOwn(entry,'archived_at')?`<button type="button" class="portal-small-button" data-request-archive>${entry.archived_at?'Volver a la bandeja':'Archivar solicitud'}</button>`:''}
  </div>
 </div>
 <div class="admin-detail-tabs" role="group" aria-label="Secciones de la solicitud">
  ${views.map(([id,label])=>`<button type="button" data-detail-view="${id}" aria-pressed="false" aria-controls="admin-record-${id}">${label}</button>`).join('')}
 </div>
 <section id="admin-record-summary" data-detail-panel="summary">
  <dl class="admin-customer">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
  ${phone?`<a class="text-link" href="https://wa.me/${phone}?text=${encodeURIComponent('Hola, te contactamos de Jey Cee sobre tu solicitud '+entry.reference+'.')}" target="_blank" rel="noopener noreferrer">Abrir conversación en WhatsApp ${portalArrow}</a>`:''}
  <details class="admin-brief" open><summary>Brief o consulta original</summary><p>${esc(entry.content)}</p></details>
  <form id="admin-update-form" data-portal-form class="admin-section">
   <h3>Estado y coordinación</h3>
   <div class="form-row"><label>Estado del servicio<select name="status">${statusOptions(entry.status)}</select></label><label>Responsable interno<input name="assignee" value="${esc(entry.assignee)}" maxlength="100"></label></div>
   <label>Fecha objetivo (visible al cliente)<input name="dueDate" type="date" value="${esc(entry.due_date||'')}"></label>
   <label>Actualización para el cliente (opcional)<textarea name="message" rows="2" maxlength="3000" placeholder="Qué cambió y cuál es el siguiente paso."></textarea></label>
   <label class="checkbox"><input name="notify" type="checkbox" ${entry.email?'checked':'disabled'}><span>Notificar por correo${entry.email?'':' · cliente sin correo'}</span></label>
   <button type="submit" class="button light">Guardar actualización</button>
  </form>
 </section>
 <section id="admin-record-thread" data-detail-panel="thread" hidden>
  <h3>Historial de la solicitud</h3>
  <div class="portal-thread" tabindex="0" aria-label="Historial de la solicitud">${messageCards(messages,{admin:true})}</div>
  <form id="admin-reply-form" data-portal-form class="admin-section">
   <h3>Nuevo mensaje</h3>
   <label>Visibilidad<select name="visibility"><option value="public">Respuesta al cliente</option><option value="internal">Nota interna del equipo</option></select></label>
   <label>Mensaje<textarea name="message" required maxlength="3000" rows="4"></textarea></label>
   <label class="checkbox"><input type="checkbox" name="notify" ${entry.email?'checked':'disabled'}><span>Enviar también por correo${entry.email?'':' · cliente sin correo'}</span></label>
   <button type="submit" class="button light">Guardar mensaje</button>
  </form>
 </section>
 ${!allowQuotes?'':'<section id="admin-record-quotes" data-detail-panel="quotes" hidden><div id="admin-quotes"></div></section>'}`;
}

export async function initAdmin({demo=false}={}){
 const app=document.querySelector('#admin-app');if(!app)return;
 const request=demo?(await import('./portal-demo.js')).demoRequest:api;
 let selected=null,detailView='summary',page=0,archivedInbox=false,staffName='',staffRole='';
 let listVersion=0,detailVersion=0;
 let openSignature,profile=null;
 const find=selector=>app.querySelector(selector);
 const notice=message=>{const box=find('#admin-status-message');if(box)box.textContent=message;};

 async function start(session={},initialView){
  profile=session.profile||null;
  staffName=profile?.name||'';
  staffRole=profile?.title||'';
  const views=workspaceViews.filter(([id])=>{
   if(id==='impulsa')return !demo&&profile?.owner;
   if(id==='sales')return salesAccess(profile);
   if(id==='staff')return profile?.owner||session.setupAvailable;
   if(id==='finance')return Boolean(profile);
   return canAccess(profile,id);
  }).map(([id,label])=>[id,id==='finance'&&profile?.owner?'Control financiero':label]);
  app.innerHTML=workspace(demo,profile,views);
  let contentLoaded=false,staffPanel,financePanel;
  selected=null;
  detailView='summary';
  page=0;
  archivedInbox=false;
  listVersion++;
  detailVersion++;
  function tab(view){
   views.forEach(([id])=>{
    find('#admin-'+id+'-panel').hidden=id!==view;
    find('#tab-'+id).setAttribute('aria-pressed',String(id===view));
   });
   notice('');
  }
  const agendaButton=find('#tab-agenda'), requestsButton=find('#tab-requests'), contentButton=find('#tab-content'), teamButton=find('#tab-staff');
  let agenda;
  if(agendaButton){
   agenda=initAdminAgenda(find('#admin-agenda-panel'),{request,getStaffName:()=>staffName,isOwner:profile?.owner,attachments:!demo,openRequest:requestsButton?reference=>{
    tab('requests');
    open(reference);
   }:null});
   agendaButton.onclick=()=>{tab('agenda');agenda();};
  }
  const salesButton=find('#tab-sales');
  if(salesButton){
   const sales=initSales(find('#admin-sales-panel'),{
    request,
    openRecord:reference=>{tab('requests');load();open(reference);},
    schedule:agenda?entry=>{
     tab('agenda');
     agenda({followUp:entry});
    }:null
   });
   salesButton.onclick=()=>{tab('sales');sales();};
  }
  if(requestsButton)requestsButton.onclick=()=>{tab('requests');load();};
  const impulsaButton=find('#tab-impulsa');
  if(impulsaButton)impulsaButton.onclick=async()=>{
   tab('impulsa');
   const {initImpulsaAdmin}=await import('./admin-impulsa.js');
   initImpulsaAdmin(find('#admin-impulsa-panel'),data=>request('impulsa',{},data));
  };
  const financeButton=find('#tab-finance');
  if(financeButton)financeButton.onclick=()=>{
   tab('finance');
   financePanel??=initAdminFinance(find('#admin-finance-panel'),{owner:profile.owner,request});
   financePanel();
  };
  if(teamButton)teamButton.onclick=()=>{
   tab('staff');
   const panel=find('#admin-staff-panel');
   if(profile?.owner){
    staffPanel??=initStaffPanel(panel,request);
    staffPanel();
   }else if(!staffPanel){
    initStaffSetup(panel,request,result=>start(result,'staff'),session.pinOnly);
    staffPanel=true;
   }
  };
  if(contentButton)contentButton.onclick=async()=>{
   tab('content');
   if(contentLoaded)return;
   contentLoaded=true;
   const panel=find('#admin-content-panel');
   if(demo){
    panel.innerHTML='<h1>Contenido</h1><p>El editor del portal privado permite publicar servicios, precios, planes, textos y vacantes.</p>';
    return;
   }
   await initContentEditor(panel,request);
  };

  if(!profile){
   const signature=find('#admin-signature'),signatureForm=find('#admin-signature-form'),signatureButton=find('#admin-signature-open');
   const signatureStatus=find('#admin-signature-status');
   openSignature=()=>{
    signatureStatus.textContent='';
    signatureForm.elements.staffName.value=staffName;
    signatureForm.elements.staffRole.value=staffRole;
    if(!signature.open)signature.showModal();
    signatureForm.elements.staffName.focus();
   };
   signatureButton.onclick=openSignature;
   find('#admin-signature-cancel').onclick=()=>signature.close();
   signatureForm.onsubmit=event=>{
    event.preventDefault();
    const name=signatureForm.elements.staffName.value.trim(),role=signatureForm.elements.staffRole.value.trim();
    if(name.length<2||role.length<2){signatureStatus.textContent='Completa tu nombre y cargo.';return;}
    staffName=name;staffRole=role;
    signatureButton.textContent='Editar firma';
    signature.close();
    notice('Firma guardada para esta sesión.');
   };
  }

  function switchInbox(archived){
   if(archivedInbox===archived)return;
   archivedInbox=archived;
   page=0;
   clearDetail();
   find('#admin-list').replaceChildren();
   find('#admin-inbox-active').setAttribute('aria-pressed',String(!archived));
   find('#admin-inbox-archived').setAttribute('aria-pressed',String(archived));
   find('#admin-inbox-title').textContent=archived?'Archivadas':'Bandeja';
   load();
  }
  find('#admin-inbox-active').onclick=()=>switchInbox(false);
  find('#admin-inbox-archived').onclick=()=>switchInbox(true);
  find('#admin-refresh').onclick=()=>load();
  const logout=find('#admin-logout');
  if(logout)logout.onclick=async()=>{
   logout.disabled=true;
   try{await request('logout',{},{});location.assign('/admin');}
   catch(error){notice(error.message);logout.disabled=false;}
  };
  for(const selector of ['#admin-kind','#admin-status'])find(selector).onchange=()=>{page=0;load();};
  find('#admin-search').onsubmit=event=>{event.preventDefault();page=0;load();};
  find('#admin-previous').onclick=()=>{page=Math.max(0,page-1);load();};
  find('#admin-next').onclick=()=>{page++;load();};
  find('#admin-list').onclick=event=>{
   const button=event.target.closest('[data-reference]');
   if(button)open(button.dataset.reference);
  };
  find('#tab-'+(initialView||views[0][0])).click();
 }

 function updateSelected(){
  app.querySelectorAll('#admin-list [data-reference]').forEach(button=>{
   const active=button.dataset.reference===selected;
   button.classList.toggle('is-selected',active);
   button.setAttribute('aria-pressed',String(active));
  });
 }

 function clearDetail(){
  selected=null;
  detailView='summary';
  detailVersion++;
  find('#admin-detail').innerHTML=emptyDetail;
  updateSelected();
 }

 async function load(){
  const version=++listVersion;
  notice('Cargando solicitudes…');
  find('#admin-next').disabled=true;
  find('#admin-previous').disabled=true;
  try{
   const data=await request('list',{
    kind:find('#admin-kind').value,status:find('#admin-status').value,
    search:find('#admin-search').elements.search.value,page:String(page),archived:String(archivedInbox)
   });
   if(version!==listVersion)return;
   if(!data.entries.length&&page>0){page=0;return load();}
   find('#admin-inbox-tabs').hidden=!data.archiveAvailable;
   if(data.archiveAvailable)find('#admin-inbox-archived').textContent='Archivadas ('+data.stats.archived+')';
   const metrics=[['Pedidos',data.stats.orders],['Tickets',data.stats.tickets],['Activos',data.stats.active],['Esperando al cliente',data.stats.waiting]];
   find('#admin-metrics').innerHTML=metrics.map(([label,value])=>`<article><span>${label}</span><strong>${esc(value)}</strong></article>`).join('');
   const noResults=archivedInbox?'No hay solicitudes archivadas para estos filtros.':'No hay solicitudes para estos filtros.';
   find('#admin-list').innerHTML=data.entries.length?data.entries.map(entry=>inboxEntry(entry,selected)).join(''):`<p class="portal-empty">${noResults}</p>`;
   find('#admin-page').textContent='Página '+(page+1);
   find('#admin-previous').disabled=page===0;
   find('#admin-next').disabled=!data.hasMore;
   notice('');
  }catch(error){
   if(version!==listVersion)return;
   notice(error.message);
   if(error.status===401)find('#admin-detail').innerHTML='<p>La sesión expiró. <a href="/admin">Vuelve a iniciar sesión.</a></p>';
  }
 }

 function actor(){
  if(profile)return {};
  if(staffName.length>=2&&staffRole.length>=2)return {staffName,staffRole};
  openSignature();
  throw Error('Completa y guarda tu firma. Luego vuelve a realizar la acción.');
 }

 async function open(reference,{focus=true}={}){
  const version=++detailVersion;
  try{
   const {entry,messages}=await request('detail',{reference});
   if(version!==detailVersion)return;
   if(selected!==reference)detailView='summary';
   selected=reference;
   const detail=find('#admin-detail');
   const allowQuotes=!demo&&canAccess(profile,'proposals');
   detail.innerHTML=requestDetail(entry,messages,allowQuotes);
   const archiveButton=detail.querySelector('[data-request-archive]');
   if(archiveButton)archiveButton.onclick=async()=>{
    const restoring=Boolean(entry.archived_at);
    archiveButton.disabled=true;
    notice(restoring?'Restaurando solicitud…':'Archivando solicitud…');
    try{
     await request(restoring?'restore':'archive',{reference},{version:entry.version});
     if(version===detailVersion){
      clearDetail();
      find(archivedInbox?'#admin-inbox-archived':'#admin-inbox-active').focus();
     }
     await load();
     notice(restoring?'La solicitud volvió a la bandeja.':'Solicitud archivada. Puedes recuperarla desde Archivadas.');
    }catch(error){notice(error.message);}
    finally{archiveButton.disabled=false;}
   };
   const thread=detail.querySelector('.portal-thread');
   let quotesLoaded=false;
   function show(view){
    detailView=view;
    detail.querySelectorAll('[data-detail-panel]').forEach(panel=>panel.hidden=panel.dataset.detailPanel!==view);
    detail.querySelectorAll('[data-detail-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.detailView===view)));
    if(view==='thread')thread.scrollTop=thread.scrollHeight;
    if(view==='quotes'&&allowQuotes&&!quotesLoaded){
     quotesLoaded=true;
     const box=detail.querySelector('#admin-quotes');
     box.textContent='Cargando propuestas…';
     initAdminQuotes(box,{request,reference,entry,isBusiness:entry.product_key?.endsWith('--business'),actor,canConfirmPayment:canAccess(profile,'payments'),onChange:async()=>{
      const fresh=await request('detail',{reference});
      entry.version=fresh.entry.version;
      await load();
     }});
    }
   }
   detail.querySelectorAll('[data-detail-view]').forEach(button=>button.onclick=()=>show(button.dataset.detailView));
   show(detailView);

   const reply=detail.querySelector('#admin-reply-form');
   reply.elements.visibility.onchange=()=>{
    const note=reply.elements.visibility.value==='internal';
    reply.elements.notify.disabled=note||!entry.email;
    if(note)reply.elements.notify.checked=false;
   };
   for(const [form,action] of [[detail.querySelector('#admin-update-form'),'update'],[reply,'reply']]){
    form.onsubmit=async event=>{
     event.preventDefault();
     const button=form.querySelector('[type=submit]'),values=Object.fromEntries(new FormData(form));
     const operation=action==='reply'&&values.visibility==='internal'?'note':action;
     let signature=profile?{}:{staffName,staffRole};
     if(operation!=='note'){
      try{signature=actor();}
      catch(error){notice(error.message);return;}
     }
     button.disabled=true;
     notice('Guardando…');
     try{
      const updated=await request(operation,{reference},{
       ...values,...signature,version:entry.version,notify:form.elements.notify?.checked===true,confirm:form.elements.confirm?.checked===true
      });
      if(version===detailVersion)await open(reference,{focus:false});
      await load();
      notice(demo?'Cambio guardado en la demostración.':updated.notification==='failed'
       ?'Cambio guardado. El correo no pudo confirmarse. El cliente puede verlo en Seguimiento.'
       :updated.notification==='sent'?'Cambio guardado y correo aceptado por el servidor.':'Cambio guardado.');
     }catch(error){notice(error.message);}
     finally{button.disabled=false;}
    };
   }
   updateSelected();
   if(focus){
    detail.focus({preventScroll:true});
    if(innerWidth<980)detail.scrollIntoView({block:'start',behavior:'instant'});
   }
  }catch(error){if(version===detailVersion)notice(error.message);}
 }

 if(demo){await start();return;}
 const passwordForm=find('#admin-login'),pinForm=find('#admin-pin-login'),status=find('#admin-login-status');
 function showLogin(mode,message){
  passwordForm.hidden=mode==='pin';
  pinForm.hidden=mode!=='pin';
  status.textContent=message;
 }
 for(const form of [passwordForm,pinForm]){
  const reveal=form.querySelector('[data-reveal]'),field=form.elements[reveal.dataset.reveal];
  const label=field.name==='pin'?'PIN':'contraseña';
  reveal.onclick=()=>{
   const visible=field.type==='password';
   field.type=visible?'text':'password';
   reveal.textContent=(visible?'Ocultar ':'Mostrar ')+label;
   reveal.setAttribute('aria-pressed',String(visible));
  };
  form.onsubmit=async event=>{
   event.preventDefault();
   const button=form.querySelector('[type=submit]');
   button.disabled=true;
   status.textContent='Verificando acceso…';
   try{
    const result=await request('login',{},Object.fromEntries(new FormData(form)));
    form.reset();
    await start(result);
   }catch(error){status.textContent=error.message;}
   finally{button.disabled=false;}
  };
 }
 try{await start(await request('session'));}
 catch(error){
  showLogin(error.mode,error.status===401
   ?error.mode==='pin'?'Introduce tu PIN para continuar.':'Introduce tu contraseña para continuar.'
   :error.message);
 }
}
