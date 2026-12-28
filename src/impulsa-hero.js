import {contours} from './contours.js';
import {portalArrow as arrow} from './portal-ui.js';

// This shell is also rendered before the public API responds. It contains no
// draft information, dates or claims about the availability of a campaign.
const seal=`<svg class="imp-seal" viewBox="0 0 120 120" aria-hidden="true">
 <defs><path id="imp-ring" d="M60,60m-46,0a46,46 0 1,1 92,0a46,46 0 1,1 -92,0"/></defs>
 <circle cx="60" cy="60" r="59" stroke="currentColor" stroke-opacity=".45" fill="var(--bg)" fill-opacity=".72"/>
 <circle cx="60" cy="60" r="38" stroke="currentColor" stroke-opacity=".45" fill="none"/>
 <text fill="currentColor"><textPath href="#imp-ring" textLength="288">TU TALENTO ✦ NUESTRO IMPULSO ✦ </textPath></text>
 <image href="/mark.svg" x="39" y="36" width="42" height="48"/>
</svg>`;

export function campaignHero(){
 return `<div class="imp-top">
 <div class="imp-scene"><img class="imp-art" src="/impulsa-panama.webp" width="1254" height="1254" fetchpriority="high"
 srcset="/impulsa-panama-640.webp 640w, /impulsa-panama.webp 1254w"
 sizes="(max-width:700px) 100vw, (max-width:1800px) 55vw, 990px"
 alt="Alejandro Magno en mármol con la bandera de Panamá ondeando en primer plano">${seal}</div>
 ${contours()}
 <div class="imp-intro">
  <div class="imp-kicker"><span>Iniciativa benéfica<br>de Jey Cee.</span></div>
  <h1><span class="imp-brand">Jey Cee </span>Impulsa <em>Panamá.</em></h1>
  <div class="imp-offer"><h2>Tu talento, <em>nuestro impulso.</em></h2>
  <p role="status">Consultando la disponibilidad de la convocatoria…</p>
  <noscript>Activa JavaScript para consultar las fechas y postular tu negocio.</noscript></div>
 </div></div>`;
}

export function campaignOffer(budget){
 return `<h2>Hasta <strong>${budget}</strong> en servicios digitales</h2>
  <p>Un regalo de Jey Cee para quienes emprenden en Panamá. Varios negocios recibirán servicios de diseño, desarrollo web o marketing sin costo.</p>
  <div class="imp-actions">
   <a class="button light" href="#postular">Postular gratis ${arrow}</a>
   <a class="imp-link" href="#beneficios">Ver beneficios ${arrow}</a>
  </div>`;
}
