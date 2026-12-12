import {applyContent} from './content.js';
import {priceLabel,money} from './pricing.js';
import {advisoryBalance} from './offers.js';
import {managedVersion} from './content-state.js';
import {orderReferencePattern} from './portal-data.js';
import {trackingReceipt} from './tracking-receipt.js';
import {installAntiSpam} from './antispam.js';
import {products} from './premium.js';
import {installServiceBrief} from './brief-fields.js';
import {orderSummary} from './pages.js';
import {briefMessage,requestWhatsApp} from './whatsapp.js';
import {requestProgress} from './request-progress.js';
import {saveOrderNumber,recentOrderNumber,forgetButton} from './order-drafts.js';
export function initBrief(){
 const form=document.querySelector('#checkout-form');if(!form)return;
 const select=form.elements.product,status=document.querySelector('#brief-status');
 const main=document.querySelector('main');
 const restored=history.state?.jeyceeOrderConfirmation;
 if(restored&&orderReferencePattern.test(restored.number||'')&&restored.source===location.search){
  showOrderConfirmation(main,restored.number,{portal:restored.portal===true});return;
 }
 let submissionId=crypto.randomUUID(),lastSubmission='';
 let busy=false;const submit=form.querySelector('[type=submit]');
 async function fetchChallenge(){const response=await fetch('/api/orders',{cache:'no-store',headers:{Accept:'application/json'}});let body;try{body=await response.json();}catch{throw Error('No pudimos conectar con el servicio de solicitudes. Reintenta en un momento.');}if(!response.ok||!body.challenge?.token)throw Error(body.error||'No pudimos cargar la verificación.');return body.challenge;}
 const guard=installAntiSpam(form,{refresh:fetchChallenge,requireServer:true,onStateChange:state=>{submit.disabled=busy||state!=='ready';if(state==='ready'&&!busy)status.textContent='';}});
 guard.renew().then(ok=>{if(!ok)status.textContent='El servicio de solicitudes no está disponible en este momento. Puedes reintentar la validación.';});
 try{const number=recentOrderNumber(localStorage);if(number){const note=document.querySelector('#recent-order-number');note.textContent='Última solicitud en este navegador: '+number+'. Guarda la referencia para consultar los próximos pasos.';forgetButton(note,()=>{note.remove();select.focus();});note.hidden=false;}}catch{}
 function getProduct(){return products.find(p=>p.key===select.value);}
 const serviceBrief=installServiceBrief(form,getProduct);
 const advisoryNote=document.getElementById('advisory-note');
 const initialNote=advisoryNote.textContent;
 function updateSummary(){
  const product=getProduct();
  document.querySelector('#order-summary').innerHTML=orderSummary(product);
  advisoryNote.textContent=initialNote;
  if(!form.elements.advisoryReview.checked||!product)return;
  const {balance}=advisoryBalance(product.price,true);
  const period=product.cadence==='month'?' del primer mes':'';
  advisoryNote.textContent=balance===null?'El equipo revisará el crédito al preparar tu propuesta personalizada.':
   'Si se confirma el crédito, el saldo estimado'+period+' sería '+money(balance)+' USD antes de impuestos y extras. El crédito se aplica una sola vez.';
 }
 form.elements.advisoryReview.addEventListener('change',updateSummary);
 select.addEventListener('change',()=>{serviceBrief.update();updateSummary();});
 form.addEventListener('invalid',()=>{status.textContent='Completa los campos obligatorios y la pregunta antispam antes de enviar tu solicitud.';},true);
 form.addEventListener('input',()=>{status.textContent='';});
 form.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;
  let data;try{data=Object.fromEntries(new FormData(form));for(const key of Object.keys(data))if(key.startsWith('details_'))delete data[key];Object.assign(data,serviceBrief.payload());briefMessage(getProduct(),data,'por asignar');}catch(error){status.textContent=error.message;return;}
  busy=true;submit.disabled=true;submit.textContent='Enviando solicitud…';status.textContent='Enviando tu solicitud a Jey Cee…';
  try{
   const fingerprint=JSON.stringify([data.name,data.email,data.company,data.countryCode,data.phone,data.product,data.brief,data.serviceDetails,data.advisoryReview]);if(lastSubmission&&lastSubmission!==fingerprint)submissionId=crypto.randomUUID();lastSubmission=fingerprint;
   const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,contentVersion:managedVersion,submissionId,privacy:form.elements.privacy.checked,antispam:guard.payload()})});
   let order;try{order=await response.json();}catch{throw Error('No pudimos confirmar la recepción de la solicitud. Tus datos siguen en el formulario.');}
   if(response.status===409&&order.code==='CATALOG_CHANGED'){
    const refreshed=await fetch('/api/content',{cache:'no-store'});if(!refreshed.ok)throw Error('El catálogo cambió y no pudimos actualizarlo. Tus datos siguen aquí; reintenta en un momento.');applyContent(await refreshed.json());
    for(const option of select.options){const p=products.find(p=>p.key===option.value);if(p)option.textContent=p.name+' · '+priceLabel(p.price,p.cadence);}updateSummary();
    throw Error('Actualizamos el precio y los entregables del plan. Revisa el resumen antes de volver a solicitar. Tu brief se conserva.');
   }
   if(!response.ok||order.created!==true)throw Error(order.error||'No pudimos registrar la solicitud. Intenta más tarde.');
   if(!orderReferencePattern.test(order.number))throw Error('No pudimos confirmar la referencia de la solicitud. Consulta con la agencia antes de repetirlo.');
   try{saveOrderNumber(order,localStorage);}catch{}
   try{history.replaceState({...history.state,jeyceeOrderConfirmation:{number:order.number,source:location.search,portal:order.portal===true}},'',location.href);}catch{}
   showOrderConfirmation(main,order.number,{portal:order.portal===true});
  }catch(error){status.textContent=error.message;await guard.renew();}
  finally{busy=false;submit.disabled=!guard.ready();submit.textContent='Enviar solicitud';}
 });
}

export function showOrderConfirmation(main,number,{portal=false}={}){
 const section=document.createElement('section');section.className='order-created-card';section.tabIndex=-1;section.setAttribute('aria-labelledby','order-created-title');
 const heading=document.createElement('h1');heading.id='order-created-title';heading.textContent='Solicitud recibida';
 section.append(heading);
 section.insertAdjacentHTML('beforeend',requestProgress(number,{emailOnly:!portal}));
 const link=document.createElement('a');link.id='brief-whatsapp';link.className='button light';link.href=requestWhatsApp(number);link.target='_blank';link.rel='noopener noreferrer';link.textContent='Consultar por WhatsApp';
 section.append(link);if(portal)section.append(trackingReceipt(number));main.replaceChildren(section);main.className='inner-page section order-created-page';window.scrollTo({top:0,behavior:'instant'});section.focus({preventScroll:true});
}
