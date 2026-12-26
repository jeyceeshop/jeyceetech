import {fields,states,criteria,utmKeys,dollars} from './impulsa-data.js';
import {esc,dateLabel} from './portal-ui.js';

const yes=value=>value?'Sí':'No';
const day=value=>new Date(+new Date(value)-5*3600000).toISOString().slice(0,10);
export function reportRows(entries,names){
 return [
  ['Código','Fecha (Panamá)','Estado',...fields.flat().map(([,label])=>label),'Bases','Privacidad','Versión aceptada','Promociones por correo','Promociones por WhatsApp',...utmKeys,
   ...Object.values(criteria),'Servicios asignados','Asignado USD','Observaciones','Archivo(s)','Correo de confirmación','Autorización','Publicado'],
  ...entries.map(e=>[e.code,dateLabel(e.created),states[e.status],...fields.flat().map(([k])=>k==='service'?names[e.fields[k]]:e.fields[k]),
   yes(e.consent.terms),yes(e.consent.privacy),e.consent.version,yes(e.consent.email),yes(e.consent.whatsapp),...utmKeys.map(k=>e.utm[k]),
   ...Object.keys(criteria).map(k=>e.scores[k]),e.awards.map(a=>a.name+' '+dollars(a.cents)).join(' / '),e.amount/100,e.notes,e.images,e.mail,e.permission_note,yes(e.visible)])
 ];
}
export const csv=rows=>'\uFEFF'+rows.map(row=>row.map(value=>{
 const v=String(value??'');
 return '"'+(/^[\s\u0000-\u001f]*[=+@\-＝＋－＠]/u.test(v)?"'":'')+v.replaceAll('"','""')+'"';
}).join(',')).join('\r\n');
export async function exportReport(entries,names,format){
 const rows=reportRows(entries,names);
 const filename='Jey-Cee-Impulsa.'+format;
 if(format==='xlsx'){
  const {default:write}=await import('write-excel-file/browser');
  const data=rows.map(row=>row.map(v=>typeof v==='number'?{type:Number,value:v}:{type:String,value:String(v??'')}));
  return write(data).toFile(filename);
 }
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));
 link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}
export function dashboard(entries,visits,names,budget){
 const used=entries.reduce((n,e)=>n+e.amount,0);
 const count=key=>entries.filter(e=>e.consent[key]).length;
 const contacts=entries.filter(e=>e.consent.email||e.consent.whatsapp).length;
 const metrics=[
  ['Postulaciones',entries.length],['Visitas',visits],['Conversión',visits?(entries.length*100/visits).toFixed(1)+'%':'—'],
  ['Contactos con permiso',contacts],['Asignado',dollars(used)],['Disponible',dollars(budget-used)]
 ];
 function graph(title,getKey,time=false){
  const totals=new Map();
  for(const entry of entries){
   const label=getKey(entry)||'Sin etiqueta';
   totals.set(label,(totals.get(label)||0)+1);
  }
  const rows=[...totals].sort((a,b)=>time?b[0].localeCompare(a[0]):b[1]-a[1]);
  return `<article><h3>${title}</h3>${rows.length?rows.map(([k,n])=>`<div class="ia-bar"><span>${esc(k)}</span><b>${n}</b><progress aria-label="${esc(k)}" max="${entries.length}" value="${n}"></progress></div>`).join(''):'Sin postulaciones'}</article>`;
 }
 return `<div class="ia-metrics">${metrics.map(([label,n])=>`<div>${label}<strong>${n}</strong></div>`).join('')}</div>
 <progress max="${budget}" value="${used}" aria-label="Presupuesto asignado"></progress>
 <p>Fondo de ${dollars(budget)} en servicios · Permiso de correo: ${count('email')} · WhatsApp: ${count('whatsapp')}</p>
 <details><summary>Estadísticas de la convocatoria</summary>
 <p>Visitas registradas mientras se aceptan solicitudes. Conversión = postulaciones / visitas. Las recargas cuentan como visitas. Horario de Panamá.</p>
 <div class="ia-charts">${graph('Postulaciones por día',e=>day(e.created),true)}${graph('Servicios',e=>names[e.fields.service])}
 ${graph('Provincias',e=>e.fields.province)}${graph('Categorías',e=>e.fields.category)}
 ${graph('Origen · UTM',e=>e.utm.utm_source.toLowerCase())}${graph('Medio · UTM',e=>e.utm.utm_medium.toLowerCase())}
 ${graph('Campaña · UTM',e=>e.utm.utm_campaign)}${graph('Estado',e=>states[e.status])}</div></details>`;
}
