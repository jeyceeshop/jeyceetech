import {defaultHome} from './content-state.js';
import {services,plans} from './catalog.js';
import {premiumServices} from './premium.js';
import {pricing} from './pricing.js';
import {vacancies} from './careers.js';
import {serviceSeo} from './service-seo.js';
const base={schemaVersion:1,home:defaultHome,about:{intro:'Somos Jey Cee, una agencia digital en Panamá. Trabajamos con emprendedores y empresas para crear marcas, desarrollar sitios web y planificar cómo llegar a sus clientes.',mission:['Acompañar a emprendedores y empresas a construir marcas coherentes y experiencias digitales útiles, conectando estrategia, diseño, desarrollo y marketing con las necesidades reales de su negocio.','Trabajamos con comunicación cercana, alcances claros y atención al detalle para que cada entrega tenga un propósito, pueda utilizarse y aporte una base para seguir creciendo.'],vision:['Consolidarnos como una agencia creativa y tecnológica de referencia en Panamá, reconocida por conectar ideas, personas y datos para ayudar a las marcas a evolucionar con identidad y dirección.','Aspiramos a crecer de forma sostenible, ampliar nuestras capacidades y construir relaciones de largo plazo, manteniendo la cercanía, el aprendizaje continuo y el cuidado en cada colaboración.']},planLabels:Object.fromEntries(plans.map(p=>[p.id,p.label])),featuredPlan:'pro',services:Object.fromEntries(premiumServices.map(s=>[s.slug,{name:s.name,short:s.short,definition:s.definition,approach:s.approach,inputs:s.inputs,audience:s.audience,faq:s.faq,outcomes:s.outcomes,exclusions:s.exclusions,cadence:s.cadence==='month'?'month':'project',seoTitle:serviceSeo[s.slug].title,seoDescription:serviceSeo[s.slug].description,plans:Object.fromEntries(plans.map((p,i)=>[p.id,{price:pricing[s.slug][p.id],items:s.tiers[i],exclusions:p.id==='business'?'Alcance, revisiones, licencias, producción y soporte se definen en una propuesta personalizada.':s.exclusions.replace('manual extendido, ','').replace(' y archivos editables','')}]))}])),vacancies:vacancies.map(job=>({...job,active:true}))};
// Capture immutable defaults before any live snapshot is applied.
const original=structuredClone(base);
export const serviceIds=Object.freeze(services.map(s=>s.slug));
export const planIds=Object.freeze(plans.map(p=>p.id));
export function defaultContent(){return structuredClone(original);}
