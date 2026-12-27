import {esc,badge,dateLabel} from './portal-ui.js';
import {serviceStatuses} from './portal-data.js';
import {symbol,engraving} from './admin-identity.js';

export const statusOptions=selected=>serviceStatuses.map(({id,label})=>`<option value="${id}" ${id===selected?'selected':''}>${label}</option>`).join('');

const shortcuts=[
 ['orders','order','Pedidos','order',''],
 ['tickets','ticket','Tickets','ticket',''],
 ['active','active','Activos','','active'],
 ['waiting','clock','En espera','','waiting_client']
];

export function inbox(){
 const day=new Intl.DateTimeFormat('es-PA',{timeZone:'America/Panama',weekday:'long',day:'numeric',month:'long'}).format(new Date());
 return `<section id="admin-requests-panel" aria-labelledby="admin-requests-title" hidden>
  <div class="desk-cover">
   <div class="desk-portrait" aria-hidden="true">${engraving()}</div>
   <div class="desk-eyebrow">${day}</div>
   <h1 id="admin-requests-title">Solicitudes<span>.</span></h1>
   <div id="admin-metrics" role="group" aria-label="Filtrar por los totales de la bandeja">
    ${shortcuts.map(([key,icon,label])=>`<button type="button" data-summary="${key}" aria-pressed="false">
      <span>${symbol(icon)}${label}</span><strong>—</strong>
     </button>`).join('')}
   </div>
  </div>
  <div class="admin-workspace">
   <section class="admin-inbox" aria-label="Solicitudes de clientes">
    <div class="admin-inbox-heading">
     <h2 id="admin-inbox-title">Bandeja</h2>
     <div class="admin-detail-tabs admin-inbox-tabs" id="admin-inbox-tabs" role="group" aria-label="Vista de solicitudes" hidden>
      <button type="button" id="admin-inbox-active" aria-pressed="true">Bandeja</button>
      <button type="button" id="admin-inbox-archived" aria-pressed="false">Archivadas</button>
     </div>
     <button type="button" class="desk-refresh" id="admin-refresh" title="Actualizar bandeja" aria-label="Actualizar bandeja">${symbol('refresh')}</button>
    </div>
    <form class="admin-filters" id="admin-search" data-portal-form role="search" aria-label="Filtrar solicitudes">
     <div class="admin-search-field">
      <input aria-label="Buscar por referencia, cliente o servicio" name="search" type="search" placeholder="Referencia, cliente o servicio" maxlength="80" autocomplete="off">
      <button type="submit" aria-label="Buscar" title="Buscar">${symbol('search')}</button>
     </div>
     <select id="admin-kind" aria-label="Tipo de solicitud"><option value="">Todos los tipos</option><option value="order">Pedidos</option><option value="ticket">Tickets</option></select>
     <select id="admin-status" aria-label="Estado del servicio"><option value="">Todos los estados</option><option value="active">Solo activos</option>${statusOptions('')}</select>
     <button type="button" id="admin-reset" title="Limpiar filtros" aria-label="Limpiar filtros" hidden>${symbol('close')}</button>
    </form>
    <div class="desk-columns" aria-hidden="true"><span>Cliente</span><span>Servicio</span><span>Estado</span><span>Última actividad</span></div>
    <div id="admin-list"></div>
    <div class="admin-pagination">
     <span id="admin-page"></span>
     <button type="button" id="admin-previous" class="portal-small-button" aria-label="Página anterior" disabled>${symbol('back')}</button>
     <button type="button" id="admin-next" class="portal-small-button" aria-label="Página siguiente" disabled>${symbol('next')}</button>
    </div>
   </section>
   <section id="admin-detail" class="admin-detail panel" tabindex="-1" aria-label="Detalle de la solicitud" hidden></section>
  </div>
 </section>`;
}

export function inboxEntry(entry,selected){
 const active=selected===entry.reference;
 const date=entry.archived_at||entry.updated_at;
 const kind=entry.kind==='order'?'Pedido':'Ticket';
 return `<button type="button" class="admin-entry${active?' is-selected':''}" aria-pressed="${active}" data-reference="${esc(entry.reference)}">
   <span class="desk-person"><span class="desk-initials" aria-hidden="true">${initials(entry.name)}</span>
   <span><b>${esc(entry.name)}</b><small>${esc(entry.reference)} · ${kind}</small></span></span>
   <span class="desk-service">${esc(entry.service)}${entry.plan?'<small>'+esc(entry.plan)+'</small>':''}</span>
   ${badge(entry.status)}
   <span class="desk-date">${dateLabel(date)}</span>
   ${symbol('open')}
   ${entry.mail_status==='failed'?'<small class="portal-warning">La notificación inicial por correo no pudo confirmarse.</small>':''}
  </button>`;
}

export function initials(name){
 return esc(String(name||'').trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase());
}

// Totals describe the active inbox, independently of pagination or the search term.
export function bindFilters(app,apply){
 const form=app.querySelector('#admin-search');
 const kind=form.querySelector('#admin-kind'),status=form.querySelector('#admin-status');
 const reset=form.querySelector('#admin-reset'),search=form.elements.search;
 const metrics=app.querySelector('#admin-metrics');
 function update(archived,stats){
  const all=!kind.value&&!status.value&&!search.value;
  reset.hidden=all;
  for(const [key,,,type,state] of shortcuts){
   const button=metrics.querySelector('[data-summary="'+key+'"]');
   button.setAttribute('aria-pressed',String(!archived&&!search.value&&kind.value===type&&status.value===state));
   if(stats)button.querySelector('strong').textContent=stats[key];
  }
 }
 kind.onchange=status.onchange=()=>apply();
 form.onsubmit=event=>{event.preventDefault();apply();};
 reset.onclick=()=>{form.reset();apply();search.focus();};
 search.oninput=()=>{reset.hidden=!search.value&&!kind.value&&!status.value;};
 search.onsearch=()=>{if(!search.value)apply();};
 metrics.onclick=event=>{
  const button=event.target.closest('[data-summary]');
  if(!button)return;
  const [,,,type,state]=shortcuts.find(([key])=>key===button.dataset.summary);
  form.reset();
  if(button.getAttribute('aria-pressed')!=='true'){
   kind.value=type;
   status.value=state;
  }
  apply(false);
 };
 return update;
}
