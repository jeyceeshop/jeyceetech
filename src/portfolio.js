import {quoteWhatsApp} from './whatsapp.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const portfolioCategories=[{id:'all',label:'Todos los proyectos'},{id:'web',label:'Web y experiencias digitales'},{id:'branding',label:'Identidad y packaging'},{id:'marketing',label:'Marketing y contenido'}];
export const projects=[
 {
  slug:'proyectos-alheir',name:'Proyectos Alheir, S.A.',descriptor:'Tienda en línea de tecnología.',sector:'Tecnología y comercio electrónico',discipline:'Desarrollo web · Tienda online',categories:['web'],color:'#91d4ff',
  liveUrl:'https://alheirtechnology.com/', catalogUrl:'https://alheirtechnology.com/categoria-producto/computo/',
  image:'alheir',alt:'Imagen editorial de una computadora portátil y accesorios sobre plataformas azules.',
  headline:'Del catálogo al pago con Yappy.',
  description:'Tienda en línea para Proyectos Alheir, S.A. en Panamá, con catálogo de tecnología, carrito y opción de pago con Yappy.',
  seoDescription:'Caso real de comercio electrónico en Panamá. Conoce la tienda en línea de Proyectos Alheir, S.A., con catálogo de tecnología, carrito e integración de Yappy en la pantalla de compra.',
  objective:'Reunir la oferta de tecnología y la presentación de la empresa en una web donde el visitante pueda encontrar productos, revisar su pedido y elegir cómo continuar con la compra.',
  deliverables:[
   ['Un catálogo que se puede explorar','Categorías y subcategorías para recorrer la oferta, con buscador, filtro por precio y opciones de ordenamiento. Las tarjetas muestran disponibilidad, precio y acceso al carrito.'],
   ['Una compra con el total a la vista','El checkout reúne los datos de facturación, las cantidades del pedido, las opciones de entrega y el desglose de subtotal, ITBMS y total. Yappy aparece como opción de pago en línea.'],
   ['Una presencia para la empresa','La portada destaca productos. La sección Nosotros presenta la trayectoria de Proyectos Alheir, S.A., y el sitio ofrece contacto por WhatsApp.']
  ],
  services:[['tiendas-online','Tiendas online'],['desarrollo-web','Desarrollo web']],
  primaryService:'tiendas-online'
 },
 {
  slug:'marea-estudio',name:'MAREA',descriptor:'Arquitectura que se siente.',sector:'Arquitectura & interiorismo',discipline:'Diseño web · Dirección de arte',categories:['web','branding'],color:'#cdbba5',image:'marea',alt:'Mockup conceptual de MAREA: una web de arquitectura en un portátil sobre piedra clara, junto a una pieza escultórica.',
  headline:'El espacio también\nse diseña en digital.',
  description:'Una presencia editorial para un estudio de arquitectura ficticio: luz, materialidad y proyectos que hablan antes que las palabras.',
  seoDescription:'Explora MAREA, un concepto ficticio de diseño web e identidad para arquitectura. Objetivo, propuesta visual y entregables del portafolio de Jey Cee.',
  scenario:'Imaginamos un estudio de arquitectura en Panamá que quiere presentar residencias y espacios comerciales con el mismo cuidado que pone en cada plano. El punto de partida es una marca serena, con sensibilidad por los materiales y una forma cercana de entender cada espacio.',
  objective:'Traducir esa sensibilidad a una experiencia digital que dé protagonismo al trabajo del estudio y facilite iniciar una conversación sobre un proyecto.',
  approach:'Una retícula editorial, tipografía con carácter y mucho espacio en blanco. La fotografía arquitectónica lleva el peso del relato; el color aparece de forma contenida y las llamadas a la acción acompañan la lectura sin competir con las imágenes.',
  deliverables:[['Dirección visual','Paleta de piedra, carbón y terracota; composición editorial y criterios de imagen.'],['Arquitectura de contenido','Propuesta para Inicio, Estudio, Proyectos, Detalle de proyecto y Contacto.'],['Diseño de interfaz','Concepto de portada y componentes para explorar proyectos y conocer el enfoque del estudio.'],['Recorrido de contacto','Flujo propuesto para consultar por tipo de espacio, ubicación y alcance del proyecto.']],
  results:[['Presencia con carácter','Una dirección visual que conecta la arquitectura física con su presentación digital.'],['Proyectos primero','Una jerarquía de contenido que da espacio a las imágenes y al contexto de cada obra.'],['Un siguiente paso claro','Una propuesta de navegación que conduce de la inspiración al contacto.']],
  metrics:['Consultas recibidas desde el formulario','Visitas a los detalles de proyectos','Clics hacia los canales de contacto'],
  palette:[['Caliza','#e9e1d3'],['Terracota','#a56547'],['Carbón','#282622']],
  services:[['diseno-web','Diseño web'],['desarrollo-web','Desarrollo web'],['identidad-de-marca','Identidad de marca']],
  primaryService:'desarrollo-web',focus:'La imagen como punto de partida.\nLa claridad como hilo conductor.'
 },
 {
  slug:'savie-botanica',name:'SAVIE',descriptor:'Lo esencial, bien cuidado.',sector:'Belleza & cuidado personal',discipline:'Identidad visual · Packaging',categories:['branding'],color:'#b5bd9d',image:'savie',alt:'Mockup conceptual de SAVIE: frascos de cuidado personal verde salvia, cajas marfil y papelería sobre piedra travertino.',
  headline:'Una identidad que\nse siente en la piel.',
  description:'Una marca ficticia de cuidado personal donde la delicadeza del producto se expresa a través del color, el papel y cada pequeño detalle.',
  seoDescription:'Descubre SAVIE, un concepto ficticio de branding y packaging de cuidado personal. Identidad visual, envases y dirección de arte del portafolio Jey Cee.',
  scenario:'SAVIE es el escenario creativo de una línea de cuidado personal que busca una presencia tranquila y sofisticada. Imaginamos una colección pequeña que necesita distinguir sus productos sin perder unidad entre sus envases.',
  objective:'Construir una identidad reconocible y una propuesta de packaging que transmita cuidado, orden y una experiencia de marca coherente.',
  approach:'Verde salvia, vidrio esmerilado y papel marfil. Una tipografía serif sobria da personalidad a la marca, mientras una jerarquía limpia organiza el nombre de cada producto y su información. La dirección de arte pone el foco en la textura y la luz.',
  deliverables:[['Sistema de identidad','Propuesta de logotipo tipográfico, paleta cromática y criterios de composición.'],['Familia de envases','Visualización conceptual de un sérum, un tarro y sus cajas, con un lenguaje gráfico compartido.'],['Aplicaciones de marca','Exploración de papelería y presentación de producto para mantener la misma dirección visual.'],['Dirección de fotografía','Criterios de iluminación, materiales y encuadre para comunicar la experiencia del producto.']],
  results:[['Una familia reconocible','Un mismo lenguaje visual para distintos formatos de producto.'],['Información con jerarquía','Un criterio de etiquetado que equilibra identidad, nombre y datos de producto.'],['Una experiencia táctil','Una dirección de materiales y acabados que refuerza el posicionamiento de la marca.']],
  metrics:['Reconocimiento de marca en pruebas con usuarios','Comprensión de etiquetas y variantes','Preferencias de presentación de producto'],
  palette:[['Salvia','#8b9577'],['Marfil','#f0e9dc'],['Tinta','#343a30']],
  services:[['identidad-de-marca','Identidad de marca'],['packaging','Diseño de packaging'],['manual-de-marca','Manual de marca']],
  primaryService:'packaging',focus:'Menos ruido. Más intención.\nUna marca que se reconoce al detalle.'
 },
 {
  slug:'brasa-cocina',name:'BRASA',descriptor:'El sabor tiene identidad.',sector:'Gastronomía & hospitalidad',discipline:'Branding · Experiencia digital',categories:['branding','web','marketing'],color:'#d17a52',image:'brasa',alt:'Mockup conceptual de BRASA: menú terracota, fotografía gastronómica y una web móvil para un restaurante ficticio.',
  headline:'Una marca que\nabre el apetito.',
  description:'Un concepto de restaurante contemporáneo inspirado en la calidez de reunirse a la mesa: identidad, contenido y una experiencia móvil con mucho sabor.',
  seoDescription:'Conoce BRASA, un restaurante ficticio diseñado como ejemplo de branding, contenido y experiencia web móvil en el portafolio creativo de Jey Cee.',
  scenario:'Imaginamos un restaurante en Panamá que mezcla una cocina contemporánea con una atención cálida. Su marca necesita sentirse igual de propia en la mesa, en Instagram y cuando alguien la descubre desde el teléfono.',
  objective:'Conectar la experiencia del restaurante con una identidad expresiva y un recorrido digital sencillo para explorar la carta e iniciar un pedido o reserva.',
  approach:'Terracota, marfil y tonos profundos para una presencia cálida. Una tipografía contundente aporta energía; la fotografía gastronómica y la composición de menús hacen que el producto sea el protagonista. La interfaz móvil prioriza la carta y el siguiente paso.',
  deliverables:[['Identidad y tono','Exploración de marca tipográfica, símbolo, color y un lenguaje cercano para comunicar la propuesta gastronómica.'],['Menú y aplicaciones','Visualización de carta, tarjeta y elementos de mesa con una dirección gráfica unificada.'],['Concepto de web móvil','Diseño de una portada con plato destacado y una llamada a la acción para iniciar el pedido.'],['Dirección de contenido','Lineamientos para fotografía de platos y piezas de campaña que conecten con la identidad.']],
  results:[['Una experiencia conectada','Un concepto consistente entre el menú físico, la mesa y la pantalla del teléfono.'],['El producto al centro','Una dirección fotográfica y visual que da protagonismo a la comida.'],['Una acción fácil de encontrar','Una propuesta móvil que hace visible el acceso a la carta y al pedido.']],
  metrics:['Clics hacia pedidos o reservas','Consultas por los canales oficiales','Interacción con el contenido gastronómico'],
  palette:[['Fuego','#b14c2e'],['Crema','#f3e5ce'],['Vino','#4a241e']],
  services:[['branding-estrategico','Branding estratégico'],['diseno-web','Diseño web'],['redes-sociales','Redes sociales']],
  primaryService:'branding-estrategico',focus:'Del primer vistazo\na las ganas de volver.'
 },
 {
  slug:'aurea-bienestar',name:'ÁUREA',descriptor:'Tu momento, en equilibrio.',sector:'Bienestar & movimiento',discipline:'UX/UI · Producto digital',categories:['web','marketing'],color:'#b8adc9',image:'aurea',alt:'Mockup conceptual de ÁUREA: una interfaz móvil de reservas de bienestar y una tarjeta de membresía en tonos lavanda.',
  headline:'Más calma.\nMenos fricción.',
  description:'Una experiencia de reserva para un estudio de bienestar ficticio. Diseño sereno, información clara y un recorrido pensado para elegir una clase con facilidad.',
  seoDescription:'Explora ÁUREA, un concepto ficticio de UX/UI y reservas para un estudio de bienestar. Diseño de producto digital del portafolio creativo de Jey Cee.',
  scenario:'ÁUREA parte de una situación imaginada: un estudio de pilates y bienestar quiere organizar la información de sus clases y presentar una experiencia digital más clara para su comunidad.',
  objective:'Diseñar un recorrido de reserva comprensible, con clases, horarios y próximos pasos visibles desde el teléfono.',
  approach:'Una interfaz de tonos lavanda y piedra, tipografía legible y jerarquías contenidas. El recorrido propuesto organiza cuatro momentos: conocer la actividad, elegir una clase, seleccionar horario y revisar la solicitud antes de confirmarla.',
  deliverables:[['Flujo de experiencia','Estructura conceptual de descubrimiento, selección de clase, horario y revisión de reserva.'],['Diseño de interfaz móvil','Visualización de portada y selección de horarios con componentes consistentes.'],['Lenguaje de producto','Criterios de textos, botones y mensajes para acompañar decisiones de forma clara.'],['Aplicación de identidad','Exploración de una tarjeta de membresía alineada con la experiencia digital.']],
  results:[['Una experiencia con dirección','Una propuesta de recorrido que organiza la información antes de pedir una decisión.'],['Consistencia entre pantallas','Una base visual compartida para componentes, calendario y llamadas a la acción.'],['Una marca que acompaña','Una expresión serena y legible, coherente con el universo del bienestar.']],
  metrics:['Finalización del flujo de reserva','Puntos de abandono por paso','Comprensión del recorrido en pruebas de uso'],
  palette:[['Lavanda','#b6a7c4'],['Piedra','#ece7e3'],['Ciruela','#463a50']],
  services:[['diseno-de-interaccion','Diseño de interacción UX/UI'],['productos-digitales','Productos digitales'],['marketing-digital','Marketing digital']],
  primaryService:'diseno-de-interaccion',focus:'Diseñar para sentir bienestar.\nY para saber qué hacer después.'
 }
];
export const projectPath=project=>'/portafolio/'+project.slug;
export const projectForPath=path=>projects.find(project=>projectPath(project)===path);
const image=(project,{priority=false,home=false}={})=>`<img src="/portfolio/${project.image}.webp" srcset="/portfolio/${project.image}-768.webp 768w, /portfolio/${project.image}.webp 1536w" sizes="${priority?'90vw':home?'(max-width: 760px) 90vw, 44vw':'(max-width: 760px) 90vw, 44vw'}" width="1536" height="1024" alt="${esc(project.alt)}" ${priority?'fetchpriority="high"':'loading="lazy"'} decoding="async">`;
export function projectCard(project,index,{home=false}={}){return `<a class="portfolio-card${project.liveUrl?' portfolio-card--live':''}" href="${projectPath(project)}" data-categories="${project.categories.join(' ')}" style="--project-color:${project.color}"><div class="portfolio-card-visual">${image(project,{home})}<span class="portfolio-concept-label">${project.liveUrl?'Proyecto real':'Proyecto conceptual'}</span><span class="portfolio-card-open" aria-hidden="true">↗</span></div><div class="portfolio-card-caption"><div><span class="portfolio-card-discipline">${esc(project.discipline)}</span><h3>${esc(project.name)} <span>${esc(project.descriptor)}</span></h3><p>${esc(project.description)}</p></div><span class="portfolio-card-number" aria-hidden="true">0${index+1}</span></div><span class="portfolio-card-link">${project.liveUrl?'Ver el caso':'Explorar el concepto'} <span aria-hidden="true">↗</span></span></a>`;}
export function portfolioPreview(){return `<section class="section home-portfolio" aria-labelledby="home-portfolio-title"><div class="section-heading"><span class="eyebrow">PORTAFOLIO / UNA MUESTRA DE NUESTRA MIRADA</span><h2 id="home-portfolio-title">La intención se piensa.<br><em>El diseño se ve.</em></h2><p>Sitios en funcionamiento y exploraciones creativas de Jey Cee.</p></div><div class="portfolio-grid">${projects.slice(0,2).map((p,i)=>projectCard(p,i,{home:true})).join('')}</div><div class="section-end-link"><span>Diseño web, identidad y experiencias con carácter.</span><a class="text-link" href="/portafolio">Ver todo el portafolio ↗</a></div></section>`;}
export function portfolioIndex(){return `<section class="portfolio-intro"><div class="portfolio-intro-heading"><span class="eyebrow">JEY CEE / PORTAFOLIO CREATIVO</span><h1>Ideas con intención.<br><em>Marcas con carácter.</em></h1></div><div class="portfolio-intro-bottom"><p>Explora proyectos publicados y conceptos de identidad, diseño y experiencias digitales.</p></div></section><section class="portfolio-collection" aria-label="Proyectos del portafolio"><div class="portfolio-filter-bar"><div class="portfolio-filters" role="group" aria-label="Filtrar proyectos por especialidad" hidden>${portfolioCategories.map(c=>`<button type="button" data-portfolio-filter="${c.id}" aria-pressed="${c.id==='all'}">${c.label}<span>${c.id==='all'?projects.length:projects.filter(p=>p.categories.includes(c.id)).length}</span></button>`).join('')}</div><p id="portfolio-filter-status" role="status" aria-live="polite">${projects.length} proyectos</p></div><div class="portfolio-grid" id="portfolio-projects">${projects.map((p,i)=>projectCard(p,i)).join('')}</div></section>${portfolioCta()}`;}
function portfolioCta(project){return `<section class="portfolio-cta"><span class="eyebrow">LA SIGUIENTE HISTORIA PUEDE SER LA TUYA</span><h2>Tu idea merece<br><em>su propia dirección.</em></h2><p>Conversemos sobre tu negocio, lo que necesitas y cómo darle forma. La cotización es gratis.</p><div><a class="button light" href="/contacto?tipo=cotizacion${project?'&servicio='+project.primaryService+'&proyecto='+project.slug:''}">Hagamos tu proyecto <span aria-hidden="true">↗</span></a><a class="text-link" href="${quoteWhatsApp(project?'un proyecto similar a '+project.name+(project.liveUrl?'':' (concepto del portafolio)'):undefined)}" target="_blank" rel="noopener noreferrer">Prefiero WhatsApp ↗</a></div></section>`;}
export function portfolioProject(project){if(project.liveUrl)return liveProject(project);const next=projects[(projects.indexOf(project)+1)%projects.length];return `<article class="portfolio-project" style="--project-color:${project.color}"><header class="project-heading"><div><span class="eyebrow">PROYECTO CONCEPTUAL / ${esc(project.sector.toUpperCase())}</span><h1>${esc(project.name)}<span>${project.headline.split('\n').map(esc).join('<br>')}</span></h1></div><p>${esc(project.description)}</p></header><figure class="project-cover">${image(project,{priority:true})}<figcaption><span>JEY CEE / DIRECCIÓN CREATIVA</span><span>Visualización conceptual · Marca ficticia</span></figcaption></figure><div class="project-facts"><div><span>TIPO DE PROYECTO</span><strong>Exploración conceptual</strong></div><div><span>ESPECIALIDAD</span><strong>${esc(project.discipline)}</strong></div><div><span>SECTOR IMAGINADO</span><strong>${esc(project.sector)}</strong></div></div><section class="project-story"><div class="project-section-label"><span class="eyebrow">01 / EL PUNTO DE PARTIDA</span><h2>Entender antes<br><em>de crear.</em></h2></div><div class="project-story-copy"><h3>El escenario.</h3><p>${esc(project.scenario)}</p><h3>El objetivo.</h3><p>${esc(project.objective)}</p></div></section><section class="project-direction"><span class="eyebrow">02 / LA DIRECCIÓN CREATIVA</span><h2>${project.focus.split('\n').map(esc).join('<br>')}</h2><p>${esc(project.approach)}</p><div class="project-palette" aria-label="Paleta de colores del concepto">${project.palette.map(([name,hex])=>`<div><span style="background:${hex}" aria-hidden="true"></span><strong>${name}</strong><small>${hex.toUpperCase()}</small></div>`).join('')}</div></section><section class="project-deliverables"><div class="project-section-label"><span class="eyebrow">03 / EL TRABAJO PLANTEADO</span><h2>Del concepto<br><em>a cada detalle.</em></h2><p>El alcance creativo que plantea este ejemplo.</p></div><div class="project-deliverable-list">${project.deliverables.map(([name,description],i)=>`<article><span>0${i+1}</span><div><h3>${esc(name)}</h3><p>${esc(description)}</p></div></article>`).join('')}</div></section><section class="project-results"><span class="eyebrow">04 / RESULTADOS DEL CONCEPTO</span><h2>Lo que construye<br><em>esta propuesta.</em></h2><div class="project-results-grid">${project.results.map(([name,description],i)=>`<article><span>0${i+1}</span><h3>${esc(name)}</h3><p>${esc(description)}</p></article>`).join('')}</div><div class="project-validation"><div><span class="eyebrow">SI SE LLEVARA A LA REALIDAD</span><h3>Qué evaluaríamos después.</h3><p>Indicadores propuestos para una futura implementación, sujetos a medición.</p></div><ul>${project.metrics.map(metric=>`<li>${esc(metric)}</li>`).join('')}</ul></div></section><aside class="portfolio-editorial-note"><span class="portfolio-note-mark" aria-hidden="true">✦</span><p><strong>${esc(project.name)} es una marca ficticia.</strong> Este caso es un ejemplo conceptual de Jey Cee. Las imágenes son visualizaciones creadas para ilustrar la dirección de diseño; no representan una web publicada, una implementación para un cliente ni resultados comerciales verificados.</p></aside><section class="project-related-services"><span class="eyebrow">LAS ESPECIALIDADES DETRÁS DE LA IDEA</span><h2>Lo que podemos<br><em>crear para tu negocio.</em></h2><div>${project.services.map(([slug,name])=>`<a class="text-link" href="/servicios/${slug}">${esc(name)} ↗</a>`).join('')}</div></section>${portfolioCta(project)}<div class="project-next"><a class="text-link" href="/portafolio">← Volver al portafolio</a><a href="${projectPath(next)}"><span class="eyebrow">SIGUIENTE PROYECTO</span><strong>${esc(next.name)} <span aria-hidden="true">↗</span></strong></a></div></article>`;}
function liveProject(project){
 return `<article class="portfolio-project portfolio-live" style="--project-color:${project.color}">
  <div class="portfolio-live-hero">
   <header class="project-heading">
    <span class="eyebrow">PROYECTO REAL / COMERCIO ELECTRÓNICO</span>
    <h1>${esc(project.name)}<span>${esc(project.headline)}</span></h1>
    <p>${esc(project.description)}</p>
    <div class="quote-actions">
     <a class="button light" href="${quoteWhatsApp('una tienda en línea como la de '+project.name)}" target="_blank" rel="noopener noreferrer">Cotizar una tienda similar <span aria-hidden="true">↗</span></a>
     <a class="text-link" href="${esc(project.liveUrl)}" target="_blank" rel="noopener noreferrer">Ver tienda en línea ↗</a>
    </div>
   </header>
   <figure class="project-cover">
    ${image(project,{priority:true})}
    <figcaption>Imagen editorial del proyecto · Tecnología y comercio electrónico</figcaption>
   </figure>
  </div>
  <div class="project-facts">
   <div><span>EMPRESA</span><strong>${esc(project.name)}</strong></div>
   <div><span>SERVICIO</span><strong>${esc(project.discipline)}</strong></div>
   <div><span>MERCADO</span><strong>Panamá</strong></div>
  </div>
  <section class="project-story">
   <div class="project-section-label"><h2>Tecnología que se puede <em>comprar en línea.</em></h2></div>
   <div class="project-story-copy">
    <p>${esc(project.objective)}</p>
    <a class="text-link" href="${esc(project.catalogUrl)}" target="_blank" rel="noopener noreferrer">Explorar el catálogo de cómputo <span aria-hidden="true">↗</span></a>
   </div>
  </section>
  <section class="project-deliverables">
   <div class="project-section-label"><h2>Qué incluye <em>la tienda.</em></h2></div>
   <div class="project-deliverable-list">${project.deliverables.map(([name,description],i)=>`<article><span aria-hidden="true">0${i+1}</span><div><h3>${esc(name)}</h3><p>${esc(description)}</p></div></article>`).join('')}</div>
  </section>
  <section class="project-related-services">
   <h2>Servicios del proyecto.</h2>
   <div>${project.services.map(([slug,name])=>`<a class="text-link" href="/servicios/${slug}">${esc(name)} <span aria-hidden="true">↗</span></a>`).join('')}</div>
  </section>
  ${portfolioCta(project)}
  <a class="text-link" href="/portafolio">← Volver al portafolio</a>
 </article>`;
}
export function initPortfolio(){const grid=document.querySelector('#portfolio-projects');if(!grid)return;const filters=document.querySelector('.portfolio-filters'),status=document.querySelector('#portfolio-filter-status');filters.hidden=false;function select(id,{update=false}={}){if(!portfolioCategories.some(c=>c.id===id))id='all';let count=0;grid.querySelectorAll('[data-categories]').forEach(card=>{const visible=id==='all'||card.dataset.categories.split(' ').includes(id);card.hidden=!visible;if(visible)count++;});filters.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.portfolioFilter===id)));status.textContent=count+(count===1?' proyecto':' proyectos')+(id==='all'?'':' · '+portfolioCategories.find(c=>c.id===id).label);if(update){const url=new URL(location.href);if(id==='all')url.searchParams.delete('categoria');else url.searchParams.set('categoria',id);history.replaceState(null,'',url.pathname+url.search+url.hash);}}
 filters.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>select(button.dataset.portfolioFilter,{update:true})));select(new URLSearchParams(location.search).get('categoria')||'all');}
