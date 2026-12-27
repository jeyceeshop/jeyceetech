import './portfolio.css';
import './seo.css';
import {initMothersDayGreeting} from './mothers-day.js';
import {initChristmas} from './christmas.js';
import './support.css';
import './home-sections.css';
import './estimator.css';
import './about-founder.css';
import './portal.css';
import './home-hero.css';
import './motion.css';
import {initMotion} from './motion.js';

const path=location.pathname.replace(/\/+$/,'')||'/';

const arrow='<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>';
// Public HTML already contains the published content, navigation and SEO.
// Only the portal, transactional pages and Vite dev need client rendering.
let isPublic=!!document.querySelector('meta#published-content');
if(!isPublic){
 const {renderClientPage}=await import('./client-pages.js');
 isPublic=await renderClientPage(path);
}
if(isPublic){
 initMothersDayGreeting();
 initChristmas();
 initMotion();
 if(document.querySelector('.project-cover'))import('./art-viewer.js').then(m=>m.initArtViewer());
}
if(path==='/impulsa'||document.querySelector('.imp-banner'))import('./impulsa-entry.js').then(m=>m.initImpulsa(path));
const nav=document.querySelector('nav');
nav.id='primary-navigation';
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

const estimator=document.querySelector('#cotizador');
if(estimator)import('./estimator.js').then(m=>m.initEstimator(estimator));
if(document.querySelector('#request-form'))import('./contact.js').then(m=>m.initContact());
if(document.querySelector('#portfolio-projects'))import('./portfolio.js').then(m=>m.initPortfolio());
// Inline SVG arrows avoid missing glyphs on devices without symbol fonts.
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.textContent.includes('↗')&&!['SCRIPT','STYLE','TEXTAREA','PRE'].includes(n.parentElement?.tagName)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);for(const node of nodes){const parts=node.textContent.split('↗');const fragment=document.createDocumentFragment();parts.forEach((part,i)=>{fragment.append(document.createTextNode(part));if(i<parts.length-1){const wrapper=document.createElement('span');wrapper.innerHTML=arrow;fragment.append(wrapper.firstChild);}});node.replaceWith(fragment);}
