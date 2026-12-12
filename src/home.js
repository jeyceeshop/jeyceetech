import {portfolioPreview,projects,projectPath} from './portfolio.js';
import {managedContent} from './content-state.js';
import {promotion} from './offers.js';
import {services,serviceGroups} from './catalog.js';
import {quoteWhatsApp} from './whatsapp.js';
import {renderHomeProcess,renderTeamStory} from './home-sections.js';
function featuredCase(){
 const project=projects.find(p=>p.liveUrl);
 if(!project)return '';
 return `<a class="featured-case" href="${projectPath(project)}">
  <span class="eyebrow">Proyecto publicado</span>
  <strong>${project.name}</strong>
  <span>${project.headline}</span>
  <span class="case-action">Ver caso <span aria-hidden="true">↗</span></span>
 </a>`;
}
export function renderHome(){return `
<section class="home-hero" id="inicio">
 <div class="home-hero-top"><span class="eyebrow"><i></i> Luxury in Every Detail</span><span class="micro-copy">ESTRATEGIA / IDENTIDAD / EXPERIENCIA</span></div>
 <div class="home-hero-layout"><div class="home-hero-copy"><h1>${managedContent?.home.title||'Agencia digital'}<br/>${managedContent?.home.location||'en Panamá.'}<br/><em>${managedContent?.home.emphasis||'Ideas que crecen.'}</em></h1><p>${managedContent?.home.description||'Diseñamos marcas, sitios web y tiendas en línea para empresas en Panamá. Un solo equipo para definir tu identidad, lanzar tu web y atraer clientes.'}</p><div class="hero-actions">
  <a class="button light" href="${quoteWhatsApp()}" target="_blank" rel="noopener noreferrer">Cotizar gratis por WhatsApp <span aria-hidden="true">↗</span></a>
  <a class="hero-secondary" href="/servicios">Ver servicios <span aria-hidden="true">↗</span></a>
 </div>
 <a class="home-estimate" href="/servicios#cotizador"><span aria-hidden="true">✦</span> Calcular la inversión de mi proyecto ↗</a></div>
 <div class="hero-art home-visual">
  <picture>
   <source media="(max-width: 420px) and (max-resolution: 2dppx)" srcset="/jey-cee-marble-640.webp">
   <img src="/jey-cee-marble.webp"  srcset="/jey-cee-marble-640.webp 640w, /jey-cee-marble.webp 1254w" sizes="(max-width: 600px) 88vw, (max-width: 1600px) 40vw, 740px" width="1254" height="1254" fetchpriority="high" alt="Busto grecorromano de mármol iluminado en tonos cálidos"/>
  </picture>
 </div></div>
 ${featuredCase()}
</section>
<section class="section priority-services" id="destacados"><div class="section-heading"><span class="eyebrow">DISEÑO Y TECNOLOGÍA / PANAMÁ</span><h2>De la identidad de marca<br/><em>a la primera venta.</em></h2><p>${promotion.percent}% de descuento de lanzamiento en todos los servicios.<br/>Cotización gratis.</p></div><div class="priority-grid"><a href="/servicios/desarrollo-web"><span class="eyebrow">01 / DESARROLLO WEB</span><span class="offer-pill">−${promotion.percent}%</span><h3>Tu negocio,<br/><em>conectado.</em></h3><p>Presenta tus servicios, capta consultas y recibe los mensajes de tus clientes desde una web adaptada a cada pantalla.</p><span class="priority-action">Ver planes de desarrollo web ↗</span></a><a href="/servicios/diseno-grafico"><span class="eyebrow">02 / DISEÑO GRÁFICO</span><span class="offer-pill">−${promotion.percent}%</span><h3>Tu mensaje,<br/><em>bien diseñado.</em></h3><p>Piezas digitales e impresas que comunican con claridad y mantienen el carácter de tu marca.</p><span class="priority-action">Ver planes de diseño gráfico ↗</span></a></div></section>

${portfolioPreview()}
${renderHomeProcess()}
<section class="section home-overview" id="servicios"><div class="section-heading"><span class="eyebrow">UNA AGENCIA / TODAS LAS PIEZAS</span><h2>Lo que tu marca necesita.<br/><span class="muted">En el lugar correcto.</span></h2><p>Explora nuestras ${services.length} especialidades.<br/>Los detalles y planes están en cada servicio.</p></div><div class="overview-grid">${serviceGroups.map((g,i)=>`<a href="/servicios#categoria-${g.id}"><span class="eyebrow">0${i+1} / ${services.filter(s=>s.group===g.id).length} ESPECIALIDADES</span><h3>${g.name}</h3><p>${g.description}</p><span class="overview-action">Explorar servicios ↗</span></a>`).join('')}</div><div class="section-end-link"><a class="text-link" href="/servicios">Ver todos los servicios ↗</a><a class="text-link" href="/planes">Comparar planes y precios ↗</a></div></section>
${renderTeamStory()}
<section class="home-advisory-compact" id="asesoramiento"><div><span class="eyebrow">EMPIEZA CON CLARIDAD</span><h2>Cotización gratis.<br/><em>Asesoramiento que suma.</em></h2></div><div><p>La cotización de cualquier servicio es gratis. Si necesitas asesoramiento, cuesta <strong>$20</strong>: al contratar un servicio, acreditamos íntegramente esos $20 pagados y verificados.</p><p class="form-note">Un crédito por asesoría; en planes mensuales se aplica al primer periodo.</p><a class="text-link" href="/contacto?tipo=asesoramiento">Consultar sobre asesoramiento ↗</a></div></section>
<section class="home-invite home-contact-compact" id="contacto"><div><span class="eyebrow">TU PRÓXIMO PASO EMPIEZA AQUÍ</span><h2>Cuéntanos tu idea.<br/><em>Construyamos lo que viene.</em></h2><p>Cuéntanos qué hace tu empresa, qué quieres conseguir y para cuándo lo necesitas. Con eso podemos preparar tu cotización.</p></div><div class="compact-contact-actions"><a class="button light" href="${quoteWhatsApp()}" target="_blank" rel="noopener noreferrer">Cotizar por WhatsApp ↗</a><a class="text-link" href="/contacto?tipo=cotizacion">Prefiero el formulario ↗</a><a class="text-link" href="/quienes-somos">Conoce el estudio ↗</a><a class="text-link" href="/preguntas-frecuentes">Preguntas frecuentes ↗</a></div></section>
`;}
