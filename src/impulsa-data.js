export const budgetLimit=200000; // centavos de USD
export const dollars=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:2}).format(cents/100);
export const states={received:'Recibida',review:'En revisión',shortlist:'Preseleccionada',selected:'Seleccionada',rejected:'No seleccionada',delivered:'Servicio entregado'};
export const phases={draft:'Borrador',active:'Activa',paused:'Pausada',ended:'Finalizada'};
export const criteria={need:'Necesidad',feasibility:'Viabilidad',impact:'Impacto'};
export const provinces=['Bocas del Toro','Chiriquí','Coclé','Colón','Darién','Herrera','Los Santos','Panamá','Panamá Oeste','Veraguas','Emberá-Wounaan','Guna Yala','Ngäbe-Buglé','Naso Tjër Di','Otra comarca'];
const answers=['Sí','No'];
export const steps=['Datos personales','Tu emprendimiento','Lo que necesitas','Confirmación'];
export const fields=[
 [
  ['name','Nombre completo','text',110],['email','Correo electrónico','email',180],
  ['phone','WhatsApp con código de país','tel',24],['province','Provincia o comarca',provinces],
  ['district','Distrito','text',90],['town','Corregimiento','text',90]
 ],[
  ['business','Nombre comercial','text',140],
  ['category','Categoría del negocio',['Alimentos y bebidas','Artesanía','Belleza y bienestar','Comercio','Educación','Industrias creativas','Moda','Servicios profesionales','Tecnología','Turismo','Agro','Otra']],
  ['age','Tiempo de funcionamiento',['Estoy comenzando','Menos de un año','De 1 a 3 años','Más de 3 años']],
  ['story','Describe tu emprendimiento y cómo empezó','textarea',1800],
  ['instagram','Instagram del emprendimiento','text',80],
  ['facebook','Facebook','url',250,true],['site','Página web actual','url',250,true],
  ['logo','¿Cuentas con un logotipo?',answers],['identity','¿Tienes identidad visual?',answers],['online','¿Vendes por internet?',answers]
 ],[
  ['service','Servicio que deseas recibir','catalog'],
  ['challenge','¿Cuál es tu principal dificultad?','textarea',1500],
  ['reason','¿Por qué deberíamos seleccionar tu emprendimiento?','textarea',1500],
  ['impact','¿Cómo ayudaría este servicio al crecimiento de tu negocio?','textarea',1500]
 ]
];
export const utmKeys=['utm_source','utm_medium','utm_campaign','utm_term','utm_content'];
export function validateFields(input,services,groups=fields){
 const clean={};
 for(const [key,label,type,max,optional] of groups.flat()){
  let value=typeof input?.[key]==='string'?input[key].trim():'';
  if(!value&&optional){clean[key]='';continue;}
  let valid=value.length>0&&(!max||value.length<=max)&&(!['text','email','tel','url'].includes(type)||!/[\r\n]/.test(value))&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value);
  if(Array.isArray(type))valid=type.includes(value);
  if(type==='catalog')valid=services.includes(value);
  if(type==='textarea')valid=valid&&value.length>=10;
  if(type==='email'){
   value=value.toLowerCase();
   valid=valid&&/^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/.test(value);
  }
  if(type==='tel'){
   value=value.replace(/[ ()-]/g,'');
   valid=valid&&/^\+[1-9]\d{7,14}$/.test(value)&&(!value.startsWith('+507')||value.length===12);
  }
  if(type==='url'){
   try{const url=new URL(value);valid=valid&&['https:','http:'].includes(url.protocol)&&!url.username&&!url.password;}
   catch{valid=false;}
  }
  if(key==='instagram'){
   value=value.replace(/^https?:\/\/(www\.)?instagram\.com\//i,'').replace(/^@/,'').replace(/\/$/,'').toLowerCase();
   valid=valid&&/^[a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?$/.test(value);
  }
  if(!valid)throw Object.assign(Error('Revisa el campo «'+label+'».'+(type==='textarea'?' Escribe al menos 10 caracteres.':'')),{field:key,status:400});
  clean[key]=value;
 }
 return clean;
}
export const initialCampaign={
 title:'Jey Cee Impulsa Panamá',phase:'draft',budget:budgetLimit,
 terms:`Pueden postularse emprendimientos que operan o están comenzando en Panamá. Quien postula debe estar autorizado para representar al negocio y compartir los materiales. Se admite una postulación por emprendimiento y convocatoria. No se cobran inscripciones ni se exige compra.

La agencia evalúa la necesidad descrita, la viabilidad del alcance y el impacto previsto en el negocio. El equipo selecciona manualmente a varios beneficiarios según estas consideraciones y el presupuesto disponible. No hay sorteo. Postular no garantiza la selección.

El apoyo consiste en servicios de Jey Cee, sin entrega de efectivo. El alcance y el valor se confirman con cada beneficiario antes de comenzar. Alojamiento, dominios, impresión, pauta y licencias externas quedan fuera salvo acuerdo escrito. No hay obligación de adquirir extras.

Al concluir la evaluación contactaremos directamente a las personas seleccionadas. Solo publicaremos el nombre comercial y los servicios con autorización previa. El uso de imágenes o testimonios en el portafolio requiere un permiso adicional.`,
 privacy:`Jey Cee usará los datos de contacto, la información del negocio y los archivos para gestionar la convocatoria, revisar la solicitud y comunicar resultados. Registramos visitas agregadas y parámetros de origen de la campaña. Usamos proveedores de alojamiento, base de datos y correo para estas tareas. El acceso a las postulaciones está restringido.

Adjunta solo material propio o autorizado. Evita documentos de identidad, datos bancarios o contenido sensible. Conservaremos los datos mientras se gestione la convocatoria y las obligaciones que correspondan. Puedes solicitar acceso, rectificación, eliminación o retiro del consentimiento en hello@jeycee.shop.

El envío de promociones por correo o WhatsApp es opcional e independiente de la selección. Puedes retirar cada autorización en cualquier momento.`
};
