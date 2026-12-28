import './admin-tools.css';
import './brief-fields.css';
import './admin-workspace.css';
import './workspace-sales.css';
import {initializeContent} from './content.js';
import {initBrief} from './brief.js';
import {applySeo,breadcrumbHtml,indexablePaths} from './seo.js';
import {navigationHtml,footerDirectoryHtml} from './site-layout.js';
import {installAntiSpam} from './antispam.js';
import {quoteWhatsApp} from './whatsapp.js';
import {mailboxes} from './email-routing.js';
import {renderHome} from './home.js';
import {renderPage,escape} from './pages.js';

export async function renderClientPage(path){
 if(path==='/admin'||path==='/seguimiento'){
  // A snapshot restored by browser navigation can outlive the server session.
  window.addEventListener('pagehide',event=>{if(event.persisted)document.querySelector('main').hidden=true;});
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
 }
 const contentSnapshot=await initializeContent(path);
 document.querySelector('nav').innerHTML=navigationHtml();
 const main=document.querySelector('main');
 if(path==='/'){
  main.innerHTML=renderHome();
 }else if(path!=='/impulsa'||!main.querySelector('#impulsa')){
  main.className='inner-page section';
  main.innerHTML=breadcrumbHtml(path)+renderPage(path).html;
 }
 applySeo(path);
 const directory=document.querySelector('.footer-directory');
 if(directory)directory.outerHTML=footerDirectoryHtml();
 else document.querySelector('footer').insertAdjacentHTML('afterbegin',footerDirectoryHtml());
 document.querySelectorAll('form:not(#request-form):not(#checkout-form):not([data-portal-form])').forEach(form=>installAntiSpam(form));
 initClientForms(path,contentSnapshot);
 return indexablePaths.includes(path);
}

export function download(text,name){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function mailLink(subject,text,email){return 'mailto:'+email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(text);}
function initClientForms(path,contentSnapshot){
const dialog=document.getElementById('project-dialog');let summary='';function showSummary(text){summary=text;document.querySelector('#project-summary').textContent=text;dialog.showModal();}
dialog.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
document.querySelector('#download-brief').addEventListener('click',()=>download(summary,'solicitud-jey-cee.txt'));
document.querySelector('#download-brief').insertAdjacentHTML('afterend','<a class="button outline" id="send-summary">Abrir solicitud en mi correo ↗</a>');
const originalShow=showSummary;function present(text,email=mailboxes.business){originalShow(text);document.querySelector('#send-summary').href=mailLink((email===mailboxes.orders?'[PEDIDOS]':'[COTIZACIÓN]')+' Solicitud — Jey Cee',text,email);dialog.querySelector('p').textContent='Descarga el resumen o abre un correo a '+email+'. Nada se envía automáticamente.';}
const contact=document.querySelector('#contact-form');contact?.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(contact);present(`SOLICITUD PARA JEY CEE\nCotización gratis, sin obligación de compra.\nNo es factura ni comprobante de pago.\n\nNombre: ${d.get('name')}\nCorreo: ${d.get('email')}\nServicio: ${d.get('service')}\n\nProyecto:\n${d.get('message')}`);});
if(contentSnapshot.unavailable&&document.querySelector('#checkout-form')){
 const area=document.querySelector('.checkout-grid');
 area.className='panel';
 area.innerHTML='<h2>Confirma la inversión con el equipo.</h2><p role="alert">No pudimos cargar el catálogo actualizado. Recarga la página o solicita tu cotización directamente.</p><div class="quote-actions"><a class="button light" href="'+quoteWhatsApp()+'" target="_blank" rel="noopener noreferrer">Cotizar por WhatsApp ↗</a><a class="text-link" href="mailto:'+mailboxes.business+'">Escribir por correo ↗</a></div>';
}else initBrief();
if(path==='/admin'||path==='/admin/demo')import('./admin.js').then(m=>m.initAdmin({demo:path==='/admin/demo'}));
if(path==='/seguimiento')import('./tracking.js').then(m=>m.initTracking());
const reviewForm=document.querySelector('#review-form');if(import.meta.env.DEV&&reviewForm){
 reviewForm.hidden=false;
 const section=document.getElementById('review-list').parentElement;
 section.querySelector('h2').textContent='Opiniones en este navegador';
 section.querySelector('.form-note').textContent='Prueba local. Las opiniones de este dispositivo no se publican.';const key='jeycee-local-reviews-v1';let reviews=[];try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))reviews=saved.filter(r=>typeof r.id==='string'&&typeof r.author==='string'&&typeof r.text==='string'&&Number.isInteger(r.rating)&&r.rating>=1&&r.rating<=5).slice(0,50);}catch{}
function paint(){const list=document.querySelector('#review-list');list.innerHTML=reviews.length?reviews.map(r=>`<article class="review-card"><span class="five-stars" aria-label="${r.rating} de 5 estrellas">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span><p>${escape(r.text)}</p><b>${escape(r.author)}</b><small>Prueba local · no verificada</small><button class="delete-review" data-id="${escape(r.id)}">Eliminar de este dispositivo</button></article>`).join(''):'<div class="info-box"><h3>Tu experiencia puede abrir la conversación.</h3><p>Aún no hay reseñas guardadas en este navegador. No mostramos testimonios inventados.</p></div>';}
function persist(){try{localStorage.setItem(key,JSON.stringify(reviews));return true;}catch{document.querySelector('#review-status').textContent='El navegador no permite guardar datos. No se ha guardado el cambio.';return false;}}
reviewForm.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(reviewForm),before=[...reviews];reviews.unshift({id:crypto.randomUUID(),author:d.get('author').trim().slice(0,70),text:d.get('text').trim().slice(0,1500),rating:Number(d.get('rating'))});reviews=reviews.slice(0,50);if(!persist()){reviews=before;return;}paint();reviewForm.reset();document.querySelector('#review-status').textContent='Reseña guardada solo en este dispositivo. No se ha publicado ni enviado.';});document.querySelector('#review-list').addEventListener('click',e=>{const b=e.target.closest('.delete-review');if(!b)return;const before=[...reviews];reviews=reviews.filter(r=>r.id!==b.dataset.id);if(!persist()){reviews=before;return;}paint();});paint();}
if(path==='/resenas')import('./public-reviews.js').then(m=>m.enablePublicReviews());
}
