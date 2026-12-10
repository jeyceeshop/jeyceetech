import {panamaDate} from '../src/proposals.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const messages={
 forbidden:[403,'Tu cuenta no tiene acceso a esta operación.'],
 conflict:[409,'El registro cambió. Actualiza la vista e inténtalo de nuevo.'],
 invalid_assignee:[409,'Selecciona la cuenta activa del responsable de la tarea.'],
 invalid_manual_assignee:[409,'Selecciona una cuenta activa del equipo.'],
 invalid_concept:[400,'Escribe un concepto de 2 a 140 caracteres.'],
 invalid_manual_date:[400,'La fecha de pago debe ser hoy o una fecha anterior en Panamá.'],
 paid_locked:[409,'Cambia el estado del pago a pendiente antes de corregir el importe.'],
 missing_amount:[400,'Indica cuánto se pagó por la tarea.'],
 not_earned:[409,'Completa la tarea antes de registrar el pago.'],
 invalid_payment_date:[400,'La fecha de pago debe estar entre la fecha de finalización y hoy en Panamá.']
};

function fail(message,status=400){throw Object.assign(Error(message),{status});}

function checkId(id,version,minimum=1){
 if(typeof id!=='string'||!uuid.test(id)||!Number.isInteger(version)||version<minimum||version>2147483646){
  fail('Actualiza la vista antes de guardar.');
 }
}

export function amountCents(value){
 if(typeof value!=='string'||!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(value.trim())){
  fail('Escribe un importe válido en USD con hasta dos decimales.');
 }
 const [whole,fraction='']=value.trim().split(/[.,]/);
 const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!cents)fail('El importe debe ser mayor que cero.');
 return cents;
}

function validDate(date){
 const parsed=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)?Date.parse(date+'T12:00:00Z'):NaN;
 return Number.isFinite(parsed)&&!date.startsWith('0000')&&new Date(parsed).toISOString().slice(0,10)===date;
}

function financeTitle(value){
 const title=typeof value==='string'?value.trim():'';
 if(title.length<2||title.length>140||/[\p{Cc}]/u.test(title))fail('Escribe un concepto de 2 a 140 caracteres.');
 return title;
}

export function checkedFinance(result){
 if(!result)fail('No encontramos ese registro.',404);
 for(const [reason,[status,message]] of Object.entries(messages)){
  if(result[reason])fail(message,status);
 }
 return result;
}

export async function agendaCompensation(db,token,ids){
 try{
  return checkedFinance(await db.taskCompensationForAgenda(token,ids));
 }catch(error){
  if(error.portalCode==='PORTAL_DATABASE_SETUP_REQUIRED'||error.code==='42883')return null;
  throw error;
 }
}

export async function readFinance(db,token,query){
 const month=query.month??panamaDate().slice(0,7);
 if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month.startsWith('0000')){
  fail('Selecciona un mes válido.');
 }
 return checkedFinance(await db.financeReport(token,month+'-01'));
}

export async function changeFinance(db,token,action,data){
 const {id,version}=data;
 if(action==='finance-manual-payment-save'||action==='finance-manual-payment-delete'){
  const deleting=action==='finance-manual-payment-delete';
  checkId(id,version,deleting?1:0);
  if(deleting)return checkedFinance(await db.saveManualPayment(token,id,version,null));
  const {staffId,date}=data;
  if(typeof staffId!=='string'||!uuid.test(staffId))fail('Selecciona al integrante del equipo.');
  if(!validDate(date))fail('Selecciona una fecha de pago válida.');
  const payment={staffId,date,title:financeTitle(data.title),amount:amountCents(data.amount)};
  return checkedFinance(await db.saveManualPayment(token,id,version,payment));
 }
 if(action==='finance-payment-register'){
  checkId(id,version);
  if(typeof data.staffId!=='string'||!uuid.test(data.staffId))fail('Selecciona al integrante del equipo.');
  if(!validDate(data.date))fail('Selecciona una fecha de pago válida.');
  const amount=data.amount==null?null:amountCents(data.amount);
  return checkedFinance(await db.registerTaskPayment(token,id,version,data.staffId,amount,data.date));
 }

 if(action==='task-compensation'){
  checkId(id,version,0);
  checkId(id,data.taskVersion);
  const amount=data.amount===null?null:amountCents(data.amount);
  if(amount!==null&&(typeof data.staffId!=='string'||!uuid.test(data.staffId)))fail('Selecciona el responsable.');
  return checkedFinance(await db.setTaskCompensation(token,id,data.taskVersion,version,amount===null?null:data.staffId,amount));
 }

 if(action==='task-payment'){
  checkId(id,version);
  if(typeof data.paid!=='boolean')fail('Indica si el importe se pagó.');
  const date=data.paid?(data.date??panamaDate()):null;
  if(data.paid&&!validDate(date))fail('Selecciona una fecha de pago válida.');
  return checkedFinance(await db.setTaskPayment(token,id,version,data.paid,date));
 }

 const deleting=action==='finance-entry-delete';
 checkId(id,version,deleting?1:0);
 if(deleting)return checkedFinance(await db.saveFinanceEntry(token,id,version,null));

 const {date,kind}=data;
 if(!validDate(date))fail('Selecciona una fecha válida.');
 if(!['income','expense'].includes(kind))fail('Selecciona ingreso u otro gasto.');
 return checkedFinance(await db.saveFinanceEntry(token,id,version,{date,kind,title:financeTitle(data.title),amount:amountCents(data.amount)}));
}
