import './portfolio.css';
import {initPortfolio} from './portfolio.js';
import './admin-tools.css';
import {initializeContent} from './content.js';
import {initBrief} from './brief.js';
import './brief-fields.css';
import './seo.css';
import {applySeo,breadcrumbHtml,indexablePaths} from './seo.js';
import {initMothersDayGreeting} from './mothers-day.js';
import {initChristmas} from './christmas.js';
import {navigationHtml,footerDirectoryHtml} from './site-layout.js';
import './support.css';
import './home-sections.css';
import './about-founder.css';
import './portal.css';
import './admin-workspace.css';
import {quoteWhatsApp,officialWhatsApp} from './whatsapp.js';
import {installAntiSpam} from './antispam.js';
import {mailboxes} from './email-routing.js';
import {initContact} from './contact.js';
import {services,contactUrl,serviceGroups} from './catalog.js';
import {products} from './premium.js';
import {advisoryBalance} from './offers.js';
import {priceLabel} from './pricing.js';
import {renderHome} from './home.js';
import {renderPage,planCards,serviceCards,note,orderSummary,escape} from './pages.js';
const contentSnapshot=await initializeContent(location.pathname);
let path=location.pathname.replace(/\/+$/,'')||'/';

const arrow='<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>';
const nav=document.querySelector('nav');nav.id='primary-navigation';nav.innerHTML=navigationHtml();
document.querySelectorAll('a[href="#inicio"]').forEach(a=>a.href='/');document.querySelector('.nav-contact').href='/contacto';document.querySelector('.nav-contact').firstChild.textContent='Contáctanos ';
const main=document.querySelector('main');
if(path!=='/'){const page=renderPage(path);main.className='inner-page section';main.innerHTML=breadcrumbHtml(path)+page.html;}else{
 main.innerHTML=renderHome();
}
applySeo(path);
if(indexablePaths.includes(path)){
 initMothersDayGreeting();
 initChristmas();
}
const footerDirectory=document.querySelector('.footer-directory');if(footerDirectory)footerDirectory.outerHTML=footerDirectoryHtml();else document.querySelector('footer').insertAdjacentHTML('afterbegin',footerDirectoryHtml());
document.querySelectorAll('form:not(#request-form):not(#checkout-form):not([data-portal-form])').forEach(form=>installAntiSpam(form));
initContact();
initPortfolio();
document.querySelector('#year').textContent=new Date().getFullYear();
const menu=document.querySelector('.menu-toggle');menu.setAttribute('aria-controls','primary-navigation');
const disclosures = [...nav.querySelectorAll('button[aria-controls]')];
function setDisclosure(button, open) {
 const panel = document.getElementById(button.getAttribute('aria-controls'));
 button.setAttribute('aria-expanded', String(open));
 panel.hidden = !open;
}
function closeDropdowns() {
 disclosures.forEach(button => setDisclosure(button, false));
}
function closeMenu(){menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Abrir menú');document.querySelector('header').classList.remove('menu-open');menu.textContent='☰';closeDropdowns();}
menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',open);menu.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');document.querySelector('header').classList.toggle('menu-open',open);menu.textContent=open?'×':'☰';if(!open)closeDropdowns();});
for (const button of disclosures) {
 button.addEventListener('click', () => {
  const open = button.getAttribute('aria-expanded') !== 'true';
  closeDropdowns();
  setDisclosure(button, open);
 });
}
document.addEventListener('click', e => {
 if (!e.target.closest('header')) closeMenu();
 else if (!disclosures.some(button => button.parentElement.contains(e.target))) closeDropdowns();
});
document.addEventListener('keydown', e => {
 if (e.key !== 'Escape' || e.defaultPrevented) return;
 const open = disclosures.find(button => button.getAttribute('aria-expanded') === 'true');
 if (open) {
  setDisclosure(open, false);
  open.focus();
 } else if (menu.getAttribute('aria-expanded') === 'true') {
  closeMenu();
  menu.focus();
 }
});
nav.addEventListener('focusout', () => {
 setTimeout(() => {
  for (const button of disclosures) {
   if (!button.parentElement.contains(document.activeElement)) setDisclosure(button, false);
  }
 }, 0);
});
nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>closeMenu()));
window.matchMedia('(max-width: 1024px)').addEventListener('change',()=>closeMenu());
nav.querySelectorAll('a').forEach(a=>{if(a.pathname===path)a.setAttribute('aria-current','page');});
export function download(text,name){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function mailLink(subject,text,email){return 'mailto:'+email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(text);}
const dialog=document.getElementById('project-dialog');let summary='';function showSummary(text){summary=text;document.querySelector('#project-summary').textContent=text;dialog.showModal();}
dialog.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
document.querySelector('#download-brief').addEventListener('click',()=>download(summary,'solicitud-jey-cee.txt'));
document.querySelector('#download-brief').insertAdjacentHTML('afterend','<a class="button outline" id="send-summary">Abrir solicitud en mi correo ↗</a>');
const originalShow=showSummary;function present(text,email=mailboxes.business){originalShow(text);document.querySelector('#send-summary').href=mailLink((email===mailboxes.orders?'[PEDIDOS]':'[COTIZACIÓN]')+' Solicitud — Jey Cee',text,email);dialog.querySelector('p').textContent='Descarga el resumen o abre un correo a '+email+'. Nada se envía automáticamente.';}
const contact=document.querySelector('#contact-form');contact?.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(contact);present(`SOLICITUD PARA JEY CEE\nCotización gratis, sin obligación de compra.\nNo es factura ni comprobante de pago.\n\nNombre: ${d.get('name')}\nCorreo: ${d.get('email')}\nServicio: ${d.get('service')}\n\nProyecto:\n${d.get('message')}`);});
if(contentSnapshot.unavailable&&document.querySelector('#checkout-form')){document.querySelector('#checkout-form').innerHTML='<p role="alert">No pudimos consultar los planes actualizados. Recarga la página o contáctanos por WhatsApp.</p>';}else initBrief();
if(path==='/admin'||path==='/admin/demo')import('./admin.js').then(m=>m.initAdmin({demo:path==='/admin/demo'}));
if(path==='/seguimiento')import('./tracking.js').then(m=>m.initTracking());
const reviewForm=document.querySelector('#review-form');if(reviewForm){const key='jeycee-local-reviews-v1';let reviews=[];try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))reviews=saved.filter(r=>typeof r.id==='string'&&typeof r.author==='string'&&typeof r.text==='string'&&Number.isInteger(r.rating)&&r.rating>=1&&r.rating<=5).slice(0,50);}catch{}
function paint(){const list=document.querySelector('#review-list');list.innerHTML=reviews.length?reviews.map(r=>`<article class="review-card"><span class="five-stars" aria-label="${r.rating} de 5 estrellas">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span><p>${escape(r.text)}</p><b>${escape(r.author)}</b><small>Prueba local · no verificada</small><button class="delete-review" data-id="${escape(r.id)}">Eliminar de este dispositivo</button></article>`).join(''):'<div class="info-box"><h3>Tu experiencia puede abrir la conversación.</h3><p>Aún no hay reseñas guardadas en este navegador. No mostramos testimonios inventados.</p></div>';}
function persist(){try{localStorage.setItem(key,JSON.stringify(reviews));return true;}catch{document.querySelector('#review-status').textContent='El navegador no permite guardar datos. No se ha guardado el cambio.';return false;}}
reviewForm.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(reviewForm),before=[...reviews];reviews.unshift({id:crypto.randomUUID(),author:d.get('author').trim().slice(0,70),text:d.get('text').trim().slice(0,1500),rating:Number(d.get('rating'))});reviews=reviews.slice(0,50);if(!persist()){reviews=before;return;}paint();reviewForm.reset();document.querySelector('#review-status').textContent='Reseña guardada solo en este dispositivo. No se ha publicado ni enviado.';});document.querySelector('#review-list').addEventListener('click',e=>{const b=e.target.closest('.delete-review');if(!b)return;const before=[...reviews];reviews=reviews.filter(r=>r.id!==b.dataset.id);if(!persist()){reviews=before;return;}paint();});paint();}
if(path==='/resenas')import('./public-reviews.js').then(m=>m.enablePublicReviews());
// Inline SVG arrows avoid missing glyphs on devices without symbol fonts.
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.textContent.includes('↗')&&!['SCRIPT','STYLE','TEXTAREA','PRE'].includes(n.parentElement?.tagName)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);for(const node of nodes){const parts=node.textContent.split('↗');const fragment=document.createDocumentFragment();parts.forEach((part,i)=>{fragment.append(document.createTextNode(part));if(i<parts.length-1){const wrapper=document.createElement('span');wrapper.innerHTML=arrow;fragment.append(wrapper.firstChild);}});node.replaceWith(fragment);}
