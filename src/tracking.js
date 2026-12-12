import {recentOrderNumber,forgetButton} from './order-drafts.js';
import {centsLabel,quoteStatusLabels} from './proposals.js';
import {requestProgress} from './request-progress.js';
import {requestWhatsApp} from './whatsapp.js';
import {quoteCard,printQuote} from './quote-ui.js';
import {installAntiSpam} from './antispam.js';
import {portalRequest,esc,badge,dateLabel,messageCards,portalArrow} from './portal-ui.js';
import {statusFor} from './portal-data.js';
const refreshInterval=30_000;
const ticketNextStep={
 received:'Jey Cee revisará tu consulta y te responderá aquí.',
 confirmed:'Jey Cee te indicará cómo va a atender tu consulta.',
 in_progress:'Jey Cee está atendiendo tu consulta. Las novedades aparecerán en los mensajes.',
 waiting_client:'Revisa el último mensaje y responde con la información solicitada.',
 in_review:'Jey Cee revisará el resultado y te avisará cuando haya una actualización.',
 completed:'Si todavía necesitas ayuda, responde en esta conversación o contáctanos por WhatsApp.',
 cancelled:'Si necesitas más información sobre el cierre, consulta con Jey Cee por WhatsApp.'
};

export function initTracking(){
 const lookup=document.querySelector('#tracking-lookup');if(!lookup)return;
 const result=document.querySelector('#tracking-result'),reply=document.querySelector('#tracking-message'),verify=document.querySelector('#tracking-verify');
 const change=document.querySelector('#tracking-change');
 const refreshStatus=document.querySelector('#tracking-refresh-status');
 const summary=document.querySelector('#tracking-summary'),thread=document.querySelector('#tracking-messages');
 let credentials=null,lastMessage='',messageId=crypto.randomUUID();
 let refreshToken=null,timer,revision=0,manualRequests=0,refreshing=false;
 let summaryHtml='',quotesKey='',messagesKey='';

 async function submitTracking(body){
  revision++;manualRequests++;change.disabled=true;
  try{return await portalRequest('/api/tracking',{method:'POST',body:JSON.stringify(body)});}
  finally{revision++;manualRequests--;change.disabled=manualRequests>0;}
 }
 function scheduleRefresh(delay=refreshInterval){
  clearTimeout(timer);
  if(refreshToken&&!document.hidden)timer=setTimeout(refresh,delay);
 }
 function enableRefresh(data){
  refreshToken=data.refreshToken||null;
  refreshButton.hidden=!refreshToken;
  refreshStatus.textContent=refreshToken?'Las actualizaciones aparecen automáticamente.':'';
  scheduleRefresh();
 }
 async function refresh(){
  if(!refreshToken||document.hidden)return;
  if(refreshing||manualRequests){scheduleRefresh();return;}
  const currentRevision=revision;
  let delay=refreshInterval;
  refreshing=true;
  try{
   const data=await portalRequest('/api/tracking',{method:'POST',body:JSON.stringify({action:'refresh',reference:credentials.reference,refreshToken})});
   if(currentRevision!==revision||document.hidden)return;
   const changed=paint(data);
   if(changed)refreshStatus.textContent='Hay novedades en tu solicitud.';
   else if(refreshStatus.dataset.interrupted)refreshStatus.textContent='Las actualizaciones aparecen automáticamente.';
   delete refreshStatus.dataset.interrupted;
  }catch(error){
   if(currentRevision!==revision||document.hidden)return;
   if(error.status===401){
    refreshToken=null;refreshButton.hidden=true;
    refreshStatus.textContent='La actualización automática terminó. Cierra la consulta y vuelve a entrar para actualizarla.';
   }else{
    delay=error.status===429?120_000:60_000;
    refreshStatus.dataset.interrupted='true';
    refreshStatus.textContent='No pudimos actualizar la solicitud. Volveremos a intentarlo.';
   }
  }finally{refreshing=false;scheduleRefresh(delay);}
 }
 document.addEventListener('visibilitychange',()=>scheduleRefresh(document.hidden?refreshInterval:0));
 const fragment=new URLSearchParams(location.hash.slice(1));lookup.elements.reference.value=fragment.get('pedido')||new URLSearchParams(location.search).get('pedido')||'';
 if(location.hash||location.search){
  const url=new URL(location.href);
  url.hash='';
  url.searchParams.delete('pedido');
  history.replaceState(null,'',url.pathname+url.search);
 }
 try{
  const recent=recentOrderNumber(localStorage);
  if(recent&&!lookup.elements.reference.value){
   const fill=document.createElement('button');
   fill.type='button';
   fill.className='portal-small-button';
   fill.textContent='Usar mi última referencia de este navegador';
   fill.onclick=()=>{lookup.elements.reference.value=recent;lookup.elements.contact.focus();};
   const shortcuts=document.createElement('div');
   shortcuts.className='tracking-shortcuts';
   shortcuts.append(fill);
   forgetButton(shortcuts,()=>{
    if(lookup.elements.reference.value===recent)lookup.elements.reference.value='';
    shortcuts.remove();
    lookup.elements.reference.focus();
   });
   lookup.elements.reference.closest('label').after(shortcuts);
  }
 }catch{}
 const refreshButton=document.createElement('button');
 refreshButton.type='button';
 refreshButton.className='portal-small-button';
 refreshButton.hidden=true;
 refreshButton.textContent='Actualizar estado';
 change.before(refreshButton);
 refreshButton.onclick=async()=>{
  if(manualRequests||refreshing||!refreshToken)return;
  refreshButton.disabled=true;
  refreshStatus.textContent='Actualizando…';
  await refresh();
  refreshButton.disabled=false;
  if(refreshStatus.textContent==='Actualizando…')refreshStatus.textContent='El estado está al día.';
 };
 summary.addEventListener('click',async event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.hasAttribute('data-copy-ref')){
   try{
    await navigator.clipboard.writeText(button.dataset.copyRef);
    button.textContent='Referencia copiada';
   }catch{button.textContent='Selecciona la referencia para copiarla';}
   return;
  }
  const target=document.getElementById(button.dataset.jump);
  if(!target||target.hidden)return;
  target.tabIndex=-1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
 });
 async function challenge(){return (await portalRequest('/api/tracking')).challenge;}
 function guardFor(form,status){
  const button=form.querySelector('[type=submit]');let busy=false;
  const guard=installAntiSpam(form,{refresh:challenge,requireServer:true,onStateChange:state=>{button.disabled=busy||state!=='ready';}});
  return {guard,button,setBusy(value){busy=value;button.disabled=value||!guard.ready();},async renew(){if(!await guard.renew())status.textContent='El seguimiento no está disponible en este momento. Puedes consultar por WhatsApp o usar Contáctanos.';}};
 }
 const lookupStatus=document.querySelector('#tracking-lookup-status'),replyStatus=document.querySelector('#tracking-message-status'),verifyStatus=document.querySelector('#tracking-verify-status');
 const lookupGuard=guardFor(lookup,lookupStatus),replyGuard=guardFor(reply,replyStatus),verifyGuard=guardFor(verify,verifyStatus);lookupGuard.renew();
 function paint(data){
  reply.hidden=!data.conversationAvailable;verify.hidden=!(data.contactRequired||data.quoteContactRequired);document.querySelector('#tracking-legacy-help').hidden=data.conversationAvailable===true||data.contactRequired===true;
  const {entry}=data,quotes=data.quotes||[];
  const quote=quotes.find(q=>q.status==='accepted')||quotes.find(q=>q.status==='sent')||quotes[0];
  const next=!entry.kind
   ? '<p>Confirma el correo o teléfono de tu solicitud para ver el servicio, las fechas y la conversación.</p>'
   : entry.kind==='order'||quote
   ? requestProgress(entry.reference,{quote,verifyContact:data.quoteContactRequired,showReference:false,showQuote:false})
   : `<p><strong>Siguiente paso:</strong> ${data.contactRequired?'Confirma el correo o teléfono para abrir la conversación.':ticketNextStep[entry.status]||statusFor(entry.status).hint}</p>`;
  const html=`<article class="panel tracking-summary">
   <span class="eyebrow">${entry.kind==='ticket'?'Ticket':'Solicitud'} · ${esc(entry.reference)}</span>
   <h2>${esc(entry.service||'Estado de tu solicitud')}</h2>${entry.plan?'<p>'+esc(entry.plan)+'</p>':''}
   ${quote&&entry.status==='received'?'':badge(entry.status)}
   ${next}
   ${quote?`<div class="tracking-offer"><div><strong>${esc(quote.number)} · ${quote.paid_at?'Pago confirmado':quoteStatusLabels[quote.status]}</strong>
   ${quote.status==='sent'?`<span>Vigente hasta el ${dateLabel(quote.document.validUntil)}</span>`:''}</div><b>${centsLabel(quote.document.totalCents)} USD</b></div>`:''}
   <div class="tracking-shortcuts">
    ${!verify.hidden?'<button type="button" class="portal-small-button" data-jump="tracking-verify">Confirmar contacto</button>':''}
    ${quote?`<button type="button" class="portal-small-button" data-jump="tracking-quotes">${quote.status==='sent'?'Revisar y responder':'Ver propuestas'}</button>`:''}
    ${data.conversationAvailable?'<button type="button" class="portal-small-button" data-jump="tracking-messages">Ver mensajes</button><button type="button" class="portal-small-button" data-jump="tracking-message">Escribir al equipo</button>':''}
    <button type="button" class="portal-small-button" data-copy-ref="${esc(entry.reference)}">Copiar referencia</button>
   </div>
   <a class="text-link" href="${requestWhatsApp(entry.reference)}" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp ${portalArrow}</a>
   ${entry.createdAt?`<dl><div><dt>Recibido</dt><dd>${dateLabel(entry.createdAt)}</dd></div><div><dt>Última actualización</dt><dd>${dateLabel(entry.updatedAt)}</dd></div>${entry.dueDate?'<div><dt>Fecha objetivo acordada</dt><dd>'+dateLabel(entry.dueDate)+'</dd></div>':''}</dl>`:''}
  </article>`;
  const nextQuotesKey=JSON.stringify(quotes),nextMessagesKey=JSON.stringify(data.messages);
  const changed=html!==summaryHtml||nextQuotesKey!==quotesKey||nextMessagesKey!==messagesKey;
  if(html!==summaryHtml){summary.innerHTML=summaryHtml=html;}
  if(nextQuotesKey!==quotesKey){paintQuotes(data);quotesKey=nextQuotesKey;}
  if(nextMessagesKey!==messagesKey){
   const nearEnd=thread.scrollHeight-thread.scrollTop-thread.clientHeight<40;
   thread.innerHTML=messageCards(data.messages);
   if(!messagesKey||nearEnd)thread.scrollTop=thread.scrollHeight;
   messagesKey=nextMessagesKey;
  }
  return changed;
 }

 function paintQuotes(data){
  let box=document.querySelector('#tracking-quotes');if(!box){box=document.createElement('section');box.id='tracking-quotes';document.querySelector('#tracking-summary').after(box);}
  box.innerHTML=(data.quotes||[]).length?'<h2>Tus cotizaciones.</h2>'+data.quotes.map(q=>quoteCard(q)+`<button type="button" class="portal-small-button quote-print-button" data-print-quote="${esc(q.id)}" aria-label="Imprimir o guardar PDF · ${esc(q.number)}">Imprimir o guardar PDF</button>`+(q.status==='sent'?`<form data-portal-form data-quote="${esc(q.id)}" class="panel quote-decision"><h3>Responder a ${esc(q.number)}</h3><label>Tu nombre *<input name="name" required minlength="2" maxlength="100" autocomplete="name"></label><label>Respuesta<select name="decision"><option value="accept">Aceptar esta propuesta</option><option value="changes">Solicitar ajustes</option></select></label><label data-change-note hidden>Ajustes que necesitas *<textarea name="note" rows="3" maxlength="1000"></textarea></label><label class="checkbox" data-consent><input type="checkbox" name="consent" required><span>He leído los entregables, el precio, el plazo y las condiciones de esta propuesta y los acepto. Esta acción no confirma un pago.</span></label><button type="submit" class="button light">Confirmar respuesta</button><p role="status" data-decision-status></p></form>`:'')).join(''):'';
  for(const button of box.querySelectorAll('[data-print-quote]')){
   button.onclick=()=>printQuote(data.quotes.find(q=>q.id===button.dataset.printQuote),data.entry.reference);
  }
  for(const form of box.querySelectorAll('form')){
   const q=data.quotes.find(q=>q.id===form.dataset.quote),status=form.querySelector('[data-decision-status]'),guard=guardFor(form,status);guard.renew();
   form.elements.decision.onchange=()=>{const changes=form.elements.decision.value==='changes';form.querySelector('[data-change-note]').hidden=!changes;form.elements.note.required=changes;form.querySelector('[data-consent]').hidden=changes;form.elements.consent.required=!changes;};
   form.onsubmit=async event=>{event.preventDefault();if(!credentials||guard.button.disabled)return;guard.setBusy(true);status.textContent='Registrando respuesta…';try{const response=await submitTracking({...credentials,action:'quote-decision',id:q.id,version:q.version,name:form.elements.name.value,decision:form.elements.decision.value,note:form.elements.note.value,consent:form.elements.consent.checked,antispam:guard.guard.payload()});paint(response);result.focus({preventScroll:true});result.scrollIntoView({block:'start',behavior:'instant'});replyStatus.textContent='Respuesta registrada. Revisa el siguiente paso en el resumen.';}catch(error){status.textContent=error.message;await guard.renew();guard.setBusy(false);}};
  }
 }
 async function prepareConversation(data){if(data.contactRequired||data.quoteContactRequired)await verifyGuard.renew();if(data.conversationAvailable)await replyGuard.renew();}
 lookup.addEventListener('submit',async event=>{
  event.preventDefault();if(lookupGuard.button.disabled)return;lookupGuard.setBusy(true);lookupStatus.textContent='Consultando…';
  try{
   const values={reference:lookup.elements.reference.value.trim(),...(lookup.elements.contact.value.trim()?{contact:lookup.elements.contact.value.trim()}:{})},data=await submitTracking({...values,action:'lookup',antispam:lookupGuard.guard.payload()});
   credentials=values;enableRefresh(data);verify.elements.contact.value='';reply.elements.message.value='';lastMessage='';paint(data);lookup.hidden=true;result.hidden=false;lookupStatus.textContent='';replyStatus.textContent='';verifyStatus.textContent='';await prepareConversation(data);result.focus({preventScroll:true});result.scrollIntoView({block:'start',behavior:'instant'});
  }catch(error){lookupStatus.textContent=error.message;}finally{await lookupGuard.renew();lookupGuard.setBusy(false);}
 });
 verify.addEventListener('submit',async event=>{
  event.preventDefault();if(!credentials||verifyGuard.button.disabled)return;verifyGuard.setBusy(true);verifyStatus.textContent='Confirmando contacto…';
  try{
   const values={...credentials,contact:verify.elements.contact.value.trim()},data=await submitTracking({...values,action:'lookup',antispam:verifyGuard.guard.payload()});
   credentials=values;enableRefresh(data);paint(data);verifyStatus.textContent='';await prepareConversation(data);if(data.quotes?.length){
    const section=document.querySelector('#tracking-quotes');
    section.tabIndex=-1;
    section.focus();
   }else if(data.conversationAvailable)reply.elements.message.focus();
  }catch(error){verifyStatus.textContent=error.message;}finally{await verifyGuard.renew();verifyGuard.setBusy(false);}
 });
 reply.addEventListener('submit',async event=>{
  event.preventDefault();if(!credentials||replyGuard.button.disabled)return;replyGuard.setBusy(true);replyStatus.textContent='Enviando…';
  try{
   if(lastMessage!==reply.elements.message.value){lastMessage=reply.elements.message.value;messageId=crypto.randomUUID();}
   const data=await submitTracking({...credentials,action:'message',message:reply.elements.message.value,messageId,antispam:replyGuard.guard.payload()});
   paint(data);reply.elements.message.value='';lastMessage='';messageId=crypto.randomUUID();replyStatus.textContent='Mensaje guardado. El equipo lo verá en administración.';
  }catch(error){replyStatus.textContent=error.message;}finally{await replyGuard.renew();replyGuard.setBusy(false);}
 });
 change.addEventListener('click',()=>{revision++;refreshToken=null;clearTimeout(timer);credentials=null;summaryHtml=quotesKey=messagesKey='';refreshStatus.textContent='';delete refreshStatus.dataset.interrupted;verify.elements.contact.value='';
  reply.elements.message.value=lastMessage='';
  replyStatus.textContent=verifyStatus.textContent='';
  lookup.elements.contact.value=lookup.elements.reference.value='';
  refreshButton.hidden=result.hidden=true;
  lookup.hidden=false;
  summary.replaceChildren();
  thread.replaceChildren();
  document.querySelector('#tracking-quotes')?.remove();
  document.querySelector('#print-proposal')?.remove();
  lookupGuard.renew();
  lookup.elements.reference.focus();});
}
