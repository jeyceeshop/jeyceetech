import {portfolioPreview} from './portfolio.js';
import {esc,portalArrow} from './portal-ui.js';
import {managedContent,defaultHome} from './content-state.js';
import {promotion} from './offers.js';
import {services,serviceGroups} from './catalog.js';
import {quoteWhatsApp} from './whatsapp.js';
import {renderHomeProcess,renderTeamStory} from './home-sections.js';

const showImpulsaBanner=false;

function contours(){
 const paths=Array.from({length:24},(_,i)=>
  '<path d="M-20 '+(420+i*5)+' C410 '+(910-i*16)+' 490 '+(350+15*i)+' 890 '+(540+6*i)+' S1250 '+(560-15*i)+' 1490 '+(126+14*i)+'"/>').join('');
 return '<svg class="contour" viewBox="0 0 1440 840" fill="none" stroke="currentColor" stroke-width=".7" preserveAspectRatio="none" aria-hidden="true">'+paths+'</svg>';
}

// Existing publications may still carry the previous default copy. Keep custom edits.
const previousIntro='En Jey Cee unimos branding, desarrollo web y marketing digital. Trabajamos con tu empresa para lanzar tu marca o mejorar la presencia digital que ya tienes.';

function homeHero(){
 const {title,location,emphasis,description}=managedContent?.home||defaultHome;
 const split=emphasis.lastIndexOf(' ');
 const statement=split>0?esc(emphasis.slice(0,split))+' <em>'+esc(emphasis.slice(split+1))+'</em>':'<em>'+esc(emphasis)+'</em>';
 const intro=description===previousIntro?defaultHome.description:description;
 return `<section class="home-hero" id="inicio" aria-label="Jey Cee">
 <div class="home-hero-top"><span>Luxury in Every Detail</span></div>
 <div class="hero-composition">
  <div class="home-visual"><img src="/jey-cee-marble.webp" srcset="/jey-cee-marble-640.webp 640w, /jey-cee-marble.webp 1254w" sizes="(max-width:700px) 100vw, 65vw" width="1254" height="1254" alt="Alejandro Magno en mármol, símbolo de Jey Cee" fetchpriority="high"></div>
  <div class="folio-copy">
   <h1><span class="imprint"><span>${esc(title)}<br/>${esc(location)}</span></span> ${statement}</h1>
   <p>${esc(intro)}</p>
   <div class="folio-actions"><a href="${quoteWhatsApp()}" target="_blank" rel="noopener noreferrer">Cotizar por WhatsApp ${portalArrow}</a>
   <a href="/servicios">Ver servicios ${portalArrow}</a></div>
  </div>
 </div>
 ${contours()}
 <div class="hero-score">
 <a class="home-estimate" href="/servicios#cotizador"><img src="/mark.svg" alt="" width="20" height="23">Calcular la inversión de mi proyecto ${portalArrow}</a>
 </div>
 </section>`;
}

export function renderHome(){return `
${homeHero()}
${showImpulsaBanner?`<a class="imp-banner" href="/impulsa" hidden><img src="/mark.svg" width="40" height="46" alt=""><strong>Jey Cee <em>Impulsa Panamá</em></strong><span></span><b>Ver convocatoria <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg></b></a>`:''}
<section class="section priority-services" id="destacados"><div class="section-heading"><span class="eyebrow">DISEÑO Y TECNOLOGÍA / PANAMÁ</span><h2>De la identidad de marca<br/><em>a la primera venta.</em></h2><p>${promotion.percent}% de descuento de lanzamiento en todos los servicios.<br/>Cotización gratis.</p></div><div class="priority-grid"><a href="/servicios/desarrollo-web"><span class="eyebrow">01 / DESARROLLO WEB</span><span class="offer-pill">−${promotion.percent}%</span><h3>Tu negocio,<br/><em>conectado.</em></h3><p>Presenta tus servicios, capta consultas y recibe los mensajes de tus clientes desde una web adaptada a cada pantalla.</p><span class="priority-action">Ver planes de desarrollo web ↗</span></a><a href="/servicios/diseno-grafico"><span class="eyebrow">02 / DISEÑO GRÁFICO</span><span class="offer-pill">−${promotion.percent}%</span><h3>Tu mensaje,<br/><em>bien diseñado.</em></h3><p>Piezas digitales e impresas que comunican con claridad y mantienen el carácter de tu marca.</p><span class="priority-action">Ver planes de diseño gráfico ↗</span></a></div></section>

${portfolioPreview()}
${renderHomeProcess()}
<section class="section home-overview" id="servicios"><div class="section-heading"><span class="eyebrow">UNA AGENCIA / TODAS LAS PIEZAS</span><h2>Lo que tu marca necesita.<br/><span class="muted">En el lugar correcto.</span></h2><p>Explora nuestras ${services.length} especialidades.<br/>Los detalles y planes están en cada servicio.</p></div><div class="overview-grid">${serviceGroups.map((g,i)=>`<a href="/servicios#categoria-${g.id}"><span class="eyebrow">0${i+1} / ${services.filter(s=>s.group===g.id).length} ESPECIALIDADES</span><h3>${g.name}</h3><p>${g.description}</p><span class="overview-action">Explorar servicios ↗</span></a>`).join('')}</div><div class="section-end-link"><a class="text-link" href="/servicios">Ver todos los servicios ↗</a><a class="text-link" href="/planes">Comparar planes y precios ↗</a></div></section>
${renderTeamStory()}
<section class="home-advisory-compact" id="asesoramiento"><div><span class="eyebrow">EMPIEZA CON CLARIDAD</span><h2>Cotización gratis.<br/><em>Asesoramiento que suma.</em></h2></div><div><p>La cotización de cualquier servicio es gratis. Si necesitas asesoramiento, cuesta <strong>$20</strong>: al contratar un servicio, acreditamos íntegramente esos $20 pagados y verificados.</p><p class="form-note">Un crédito por asesoría; en planes mensuales se aplica al primer periodo.</p><a class="text-link" href="/contacto?tipo=asesoramiento">Consultar sobre asesoramiento ↗</a></div></section>
<section class="home-invite home-contact-compact" id="contacto"><div><span class="eyebrow">TU PRÓXIMO PASO EMPIEZA AQUÍ</span><h2>Cuéntanos tu idea.<br/><em>Construyamos lo que viene.</em></h2><p>Cuéntanos qué hace tu empresa, qué quieres conseguir y para cuándo lo necesitas. Con eso podemos preparar tu cotización.</p></div><div class="compact-contact-actions"><a class="button light" href="${quoteWhatsApp()}" target="_blank" rel="noopener noreferrer">Cotizar por WhatsApp ↗</a><a class="text-link" href="/contacto?tipo=cotizacion">Prefiero el formulario ↗</a><a class="text-link" href="/quienes-somos">Conoce el estudio ↗</a><a class="text-link" href="/preguntas-frecuentes">Preguntas frecuentes ↗</a></div></section>
`;}
