import {esc,dateLabel} from './portal-ui.js';
import {centsLabel,panamaDate} from './proposals.js';

import {stages} from './sales-data.js';

function row(entry,schedule){
 const [stage,next]=stages[entry.stage];
 return `<article class="sales-row">
  <div><span class="sales-reference">${esc(entry.reference)}${entry.archived_at?' · Archivada':''}</span>
   <h3>${esc(entry.company||entry.name)}</h3><p>${esc(entry.service)} ${esc(entry.plan)}</p></div>
  <div><strong>${stage}</strong><p>${entry.quote?esc(entry.quote)+' · '+centsLabel(entry.total_cents):'Sin propuesta'}</p>
   ${entry.stage==='sent'?`<p>Vence el ${dateLabel(panamaDate(new Date(entry.expires_at)))}</p>`:''}</div>
  <div><strong>${esc(entry.assignee||'Sin asignar')}</strong><p>${entry.archived_at?'En archivo':next}</p>
   ${entry.follow_up?`<p>Seguimiento · ${dateLabel(entry.follow_up)}</p>`:''}
   ${entry.attention?'<small>Requiere atención</small>':''}</div>
  <div class="sales-actions"><button type="button" class="portal-small-button" data-record="${esc(entry.reference)}">Abrir ficha</button>
   ${schedule&&!entry.archived_at&&!entry.follow_up&&!['paid','closed'].includes(entry.stage)?`<button type="button" class="portal-small-button" data-follow="${esc(entry.reference)}">Agendar</button>`:''}</div>
 </article>`;
}

export function initSales(panel,{request,openRecord,schedule}){
 panel.innerHTML=`<div class="admin-page-heading"><div><h1>Seguimiento comercial</h1>
  <p>Del primer contacto al pago confirmado.</p></div><button type="button" class="portal-small-button" data-refresh>Actualizar</button></div>
  <div class="sales-filters">
   <label>Mes de ingreso en Panamá<input type="month" placeholder="AAAA-MM" min="2000-01" max="2099-12" data-month></label>
   <label>Ver en la lista<select data-stage><option value="">Todas las etapas</option><option value="attention">Requieren atención</option>
   ${Object.entries(stages).map(([key,[label]])=>`<option value="${key}">${label}</option>`).join('')}</select></label>
   <button type="button" class="portal-small-button" data-all>Todo el historial</button>
  </div>
  <p class="form-note">El resumen cuenta una vez cada solicitud comercial del período, incluso archivada. La etapa filtra solo la lista. Las consultas de soporte entran únicamente si tienen propuesta.</p>
  <p data-notice role="status"></p><div data-sales-content></div>`;
 const find=q=>panel.querySelector(q);
 const month=find('[data-month]'),stage=find('[data-stage]'),notice=find('[data-notice]'),content=find('[data-sales-content]');
 month.value=panamaDate().slice(0,7);
 let revision=0,page=0;
 async function load(){
  const current=++revision;
  content.replaceChildren();
  if(!month.validity.valid||(month.value&&!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month.value))){notice.textContent='Revisa el mes de ingreso.';return;}
  notice.textContent='Actualizando oportunidades…';
  try{
   const data=await request('sales',{month:month.value,stage:stage.value,page:String(page)});
   if(current!==revision)return;
   if(!data.entries.length&&page){page=0;return load();}
   const {total,proposed,accepted,paid,attention,paidCents,matching}=data;
   const rate=total?new Intl.NumberFormat('es-PA',{style:'percent',maximumFractionDigits:1}).format(paid/total):'—';
   const metrics=[['Prospectos',total],['Con propuesta enviada',proposed],['Aceptadas',accepted],['Con pago',paid]];
   notice.textContent='';
   content.innerHTML=`<div class="portal-metrics">${metrics.map(([label,n])=>`<article><span>${label}</span><strong>${n}</strong><meter aria-label="${label}" min="0" max="${total||1}" value="${n}"></meter></article>`).join('')}</div>
    <div class="sales-summary"><div>Conversión a pago <strong>${rate}</strong></div>
     <div>Valor de propuestas pagadas <strong>${centsLabel(paidCents)}</strong></div>
     <button type="button" class="portal-small-button" data-priority>Requieren atención · ${attention}</button></div>
    <details><summary>Cómo se calculan estas cifras</summary>
     <p>La conversión divide solicitudes con pago confirmado entre prospectos recibidos. El importe suma sus propuestas, independientemente de la fecha de pago. El control financiero registra los movimientos por fecha.</p>
     <p>Se priorizan revisiones, seguimientos para hoy o vencidos, propuestas que vencen en 48 horas y solicitudes sin actividad durante 48 horas sin seguimiento programado visible.</p>
    </details>
    <div class="sales-count">${matching} ${matching===1?'resultado':'resultados'} · Página ${page+1} de ${Math.max(1,Math.ceil(matching/20))}</div>
    ${data.entries.map(e=>row(e,schedule)).join('')||'<p>No hay oportunidades con estos filtros.</p>'}
    <div class="admin-pagination"><button type="button" data-back class="portal-small-button" ${page?'':'disabled'}>Anterior</button>
    <button type="button" data-next class="portal-small-button" ${(page+1)*20<matching?'':'disabled'}>Siguiente</button></div>`;
   find('[data-priority]').onclick=()=>{stage.value='attention';reset();};
   find('[data-back]').onclick=()=>{page--;load();};
   find('[data-next]').onclick=()=>{page++;load();};
   for(const b of content.querySelectorAll('[data-record]'))b.onclick=()=>openRecord(b.dataset.record);
   for(const b of content.querySelectorAll('[data-follow]'))b.onclick=()=>schedule(data.entries.find(e=>e.reference===b.dataset.follow));
  }catch(error){if(current===revision)notice.textContent=error.message;}
 }
 function reset(){page=0;load();}
 month.onchange=stage.onchange=reset;
 find('[data-all]').onclick=()=>{month.value=stage.value='';reset();};
 find('[data-refresh]').onclick=load;
 return load;
}
