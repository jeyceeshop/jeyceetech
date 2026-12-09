import './admin-finance.css';
import {dateLabel,esc} from './portal-ui.js';
import {panamaDate} from './proposals.js';

const usd=new Intl.NumberFormat('es-PA',{style:'currency',currency:'USD',currencyDisplay:'narrowSymbol'});
export const financeMoney=cents=>usd.format(cents/100);

export function compensationStatus(payment){
 if(payment.paid_on)return 'Pagada el '+dateLabel(payment.paid_on);
 return payment.earned_on?'Pendiente de pago':'Por completar';
}

const amountField=(label,value='')=>`<label>${label}
 <input name="amount" type="number" min="0.01" max="9999999.99" step="0.01" inputmode="decimal" required value="${esc(value)}">
 </label>`;
const amountValue=cents=>cents==null?'':(cents/100).toFixed(2);
const cancelButton='<button type="button" class="portal-small-button" data-finance-close>Cancelar</button>';
const paymentButton=payment=>payment.earned_on?`<button type="button" class="portal-small-button" data-payment="${esc(payment.id)}">${payment.paid_on?'Volver a pendiente':'Registrar pago'}</button>`:'';

function showDialog(dialog,markup){
 dialog.innerHTML=markup;
 dialog.querySelector('[data-finance-close]').onclick=()=>dialog.close();
 dialog.oncancel=event=>{if(dialog.dataset.financeSaving)event.preventDefault();};
 if(!dialog.open)dialog.showModal();
 else dialog.querySelector('input,button')?.focus();
}

async function saveDialog(dialog,operation,onSaved){
 if(dialog.dataset.financeSaving)return;
 dialog.dataset.financeSaving='true';
 const message=dialog.querySelector('[role="status"]');
 const buttons=[...dialog.querySelectorAll('button')];
 buttons.forEach(button=>button.disabled=true);
 message.textContent='Guardando…';
 try{
  await operation();
  dialog.close();
  await onSaved();
 }catch(error){message.textContent=error.message;}
 finally{
  delete dialog.dataset.financeSaving;
  buttons.forEach(button=>button.disabled=false);
 }
}

function bindForm(dialog,operation,onSaved){
 dialog.querySelector('form').onsubmit=event=>{
  event.preventDefault();
  const data=Object.fromEntries(new FormData(event.currentTarget));
  saveDialog(dialog,()=>operation(data),onSaved);
 };
}

function editPayment(dialog,payment,request,onSaved){
 const paid=Boolean(payment.paid_on);
 showDialog(dialog,`<form data-portal-form>
  <h3 id="${dialog.getAttribute('aria-labelledby')}">${paid?'Volver a pendiente':'Registrar pago'}</h3>
  <p>${esc(payment.title)} · ${financeMoney(payment.amount_cents)}</p>
  ${paid?'':
   `<label>Fecha del pago<input name="date" type="date" required min="${esc(payment.earned_on)}" max="${panamaDate()}" value="${panamaDate()}"></label>`}
  <p role="status"></p>
  <div class="agenda-editor-actions"><button type="submit" class="button light">${paid?'Guardar corrección':'Marcar pagada'}</button>${cancelButton}</div>
 </form>`);
 bindForm(dialog,data=>request('task-payment',{},{id:payment.id,version:payment.version,paid:!paid,date:data.date}),onSaved);
}

export function editTaskCompensation(dialog,{task,team,request,onSaved}){
 const payment=task.compensation;
 const headingId=dialog.getAttribute('aria-labelledby');
 const candidates=payment?[{id:payment.staff_id,name:task.assignee}]:team.filter(person=>person.name.toLowerCase()===task.assignee.trim().toLowerCase());
 if(!candidates.length){
  showDialog(dialog,`<h3 id="${headingId}">Importe y pago</h3>
   <p>Asigna la tarea a una cuenta activa de Equipo para registrar su importe.</p>${cancelButton}`);
  return;
 }
 showDialog(dialog,`<form data-portal-form>
  <h3 id="${headingId}">Importe y pago</h3>
  <p>${esc(task.title)}</p>
  ${payment?.paid_on?`<p><strong>${financeMoney(payment.amount_cents)}</strong> · ${compensationStatus(payment)}</p>`:
   `<label>Beneficiario<select name="staffId" required>
    ${candidates.length>1?'<option value="">Selecciona la cuenta</option>':''}
    ${candidates.map(person=>`<option value="${esc(person.id)}">${esc(person.name)}${person.title?' · '+esc(person.title):''}</option>`).join('')}
   </select></label>
   ${amountField('Ganancia por completar la tarea (USD)',amountValue(payment?.amount_cents))}
   ${payment?`<p>${compensationStatus(payment)}</p>`:''}`}
  <p role="status"></p>
  <div class="agenda-editor-actions">
   ${payment?.paid_on?'':'<button type="submit" class="button light">Guardar importe</button>'}
   ${payment?paymentButton(payment):''}
   ${payment&&!payment.paid_on?'<button type="button" class="portal-small-button" data-clear-rate>Quitar importe</button>':''}
   ${cancelButton}
  </div>
 </form>`);
 const payload={id:task.id,taskVersion:task.version,version:payment?.version??0};
 if(!payment?.paid_on)bindForm(dialog,data=>request('task-compensation',{},{...payload,...data}),onSaved);
 const toggle=dialog.querySelector('[data-payment]');
 if(toggle)toggle.onclick=()=>editPayment(dialog,payment,request,onSaved);
 const clear=dialog.querySelector('[data-clear-rate]');
 if(clear)clear.onclick=()=>{
  if(confirm('¿Quitar el importe de esta tarea?'))saveDialog(dialog,()=>request('task-compensation',{},{...payload,amount:null}),onSaved);
 };
}

export function initAdminFinance(panel,{owner,request}){
 panel.classList.add('finance-panel');
 panel.innerHTML=`<div class="admin-page-heading"><div><h1>${owner?'Control financiero':'Mis ganancias'}</h1>
  <p>${owner?'Registra ingresos por trabajo, otros gastos y pagos al equipo.':'Consulta lo generado por tus tareas completadas y los pagos recibidos.'}</p></div></div>
  <div class="finance-toolbar">
   <label>Mes<input type="month" lang="es-PA" data-finance-month value="${panamaDate().slice(0,7)}" required pattern="[0-9]{4}-[0-9]{2}"></label>
   ${owner?'<button type="button" class="button light" data-finance-add disabled>Registrar movimiento</button>':''}
  </div>
  <p data-finance-status role="status"></p>
  <div data-finance-content></div>
  <dialog class="agenda-dialog" aria-labelledby="finance-dialog-title"></dialog>`;
 const month=panel.querySelector('[data-finance-month]');
 const status=panel.querySelector('[data-finance-status]'),content=panel.querySelector('[data-finance-content]');
 const add=panel.querySelector('[data-finance-add]'),dialog=panel.querySelector('dialog');
 let revision=0;

 function render(report){
  const metrics=owner?[
   ['Ingresos registrados',report.income],['Otros gastos',report.expenses],['Pagado al equipo',report.paid],
   ['Saldo registrado',report.income-report.expenses-report.paid]
  ]:[['Generado',report.earned],['Pendiente por cobrar',report.pending],['Pagado',report.paid]];
  content.innerHTML=`<div class="portal-metrics finance-metrics">
   ${metrics.map(([label,cents])=>`<article><span>${label}</span><strong>${financeMoney(cents)}</strong></article>`).join('')}
  </div>
  ${owner?`<section class="finance-section"><h2>Movimientos del mes</h2>
   <div class="staff-list">${report.entries.length?report.entries.map(entry=>`<article class="staff-account">
    <div><h3>${esc(entry.title)}</h3><p>${entry.kind==='income'?'Ingreso':'Otro gasto'} · ${dateLabel(entry.entry_date)}</p></div>
    <div class="staff-account-actions"><strong>${financeMoney(entry.amount_cents)}</strong>
     <button type="button" class="portal-small-button" data-entry="${esc(entry.id)}">Editar</button></div>
   </article>`).join(''):'<p class="portal-empty">Sin movimientos registrados para este mes.</p>'}</div>
  </section>`:''}
  <section class="finance-section"><h2>${owner?'Pagos de tareas':'Detalle de tareas'}</h2>
   ${owner?`<p class="form-note">Generado por el equipo en el mes · ${financeMoney(report.earned)}<br>
    Pendiente de pago del mes · ${financeMoney(report.pending)}</p>`:''}
   <div class="staff-list">${report.payments.length?report.payments.map(payment=>`<article class="staff-account">
    <div><h3>${esc(payment.title)}</h3><p>${owner?esc(payment.staff_name)+' · ':''}${compensationStatus(payment)}</p>
     <p>Completada el ${dateLabel(payment.earned_on)}${!payment.earned_this_month?' · generada en otro mes':''}</p></div>
    <div class="staff-account-actions"><strong>${financeMoney(payment.amount_cents)}</strong>${owner?paymentButton(payment):''}</div>
   </article>`).join(''):'<p class="portal-empty">Sin ganancias ni pagos de tareas para este mes.</p>'}</div>
  </section>`;
  content.querySelectorAll('[data-entry]').forEach(button=>button.onclick=()=>editEntry(report.entries.find(entry=>entry.id===button.dataset.entry)));
  content.querySelectorAll('[data-payment]').forEach(button=>button.onclick=()=>editPayment(
   dialog,report.payments.find(payment=>payment.id===button.dataset.payment),request,()=>load('Pago actualizado.')
  ));
 }

 async function load(success=''){
  if(!month.reportValidity())return;
  const current=++revision;
  if(add)add.disabled=true;
  status.textContent='Cargando…';
  content.replaceChildren();
  try{
   const report=await request('finance',{month:month.value});
   if(current!==revision)return;
   render(report);
   if(add)add.disabled=false;
   status.textContent=success;
  }catch(error){if(current===revision)status.textContent=error.message;}
 }

 function editEntry(existing){
  const today=panamaDate();
  const entry=existing||{id:crypto.randomUUID(),version:0,title:'',kind:'income',entry_date:month.value===today.slice(0,7)?today:month.value+'-01'};
  showDialog(dialog,`<form data-portal-form>
   <h3 id="finance-dialog-title">${existing?'Editar movimiento':'Registrar movimiento'}</h3>
   <label>Concepto<input name="title" required minlength="2" maxlength="140" value="${esc(entry.title)}" placeholder="Ej. Diseño de identidad visual"></label>
   <div class="form-row">
    <label>Tipo<select name="kind"><option value="income">Ingreso</option><option value="expense" ${entry.kind==='expense'?'selected':''}>Otro gasto</option></select></label>
    <label>Fecha<input name="date" type="date" required value="${esc(entry.entry_date)}"></label>
   </div>
   ${amountField('Importe (USD)',amountValue(entry.amount_cents))}
   <p role="status"></p>
   <div class="agenda-editor-actions">
    <button type="submit" class="button light">Guardar movimiento</button>
    ${existing?'<button type="button" class="portal-small-button" data-finance-delete>Eliminar movimiento</button>':''}
    ${cancelButton}
   </div>
  </form>`);
  const identity={id:entry.id,version:entry.version};
  bindForm(dialog,data=>request('finance-entry-save',{},{...data,...identity}),()=>load('Movimiento guardado.'));
  const remove=dialog.querySelector('[data-finance-delete]');
  if(remove)remove.onclick=()=>{
   if(confirm('¿Eliminar este movimiento?'))saveDialog(dialog,()=>request('finance-entry-delete',{},identity),()=>load('Movimiento eliminado.'));
  };
 }
 month.onchange=()=>load();
 if(add)add.onclick=()=>editEntry();
 return load;
}
