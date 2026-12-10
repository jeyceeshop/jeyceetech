import {agendaCompensation,amountCents,checkedFinance} from './finance.js';
import {taskKinds,taskPriorities,taskStatuses} from '../src/agenda-data.js';
import {displayReference,portalReferencePattern,storageReference} from '../src/portal-data.js';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function fail(message,status=400){throw Object.assign(Error(message),{status});}
function checkTaskVersion(id,version,minimum=0){
 if(typeof id!=='string'||!uuid.test(id)||!Number.isInteger(version)||version<minimum||version>2147483646){
  fail('Recarga la tarea antes de continuar.');
 }
}
function validTaskStatus(status){return typeof status==='string'&&Object.hasOwn(taskStatuses,status);}
function validDate(value){
 return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!value.startsWith('0000')
  && Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
function shortText(value,min,max,message){
 if(typeof value!=='string'||value.trim().length<min||value.trim().length>max||/[\r\n]/.test(value))fail(message);
 return value.trim();
}
function safeItem(item){
 return {...item,entry_reference:item.entry_reference?displayReference(item.entry_reference):null};
}

function savedTask(item){
 if(!item)fail('No encontramos esa tarea.',404);
 if(item.conflict)fail('Alguien actualizó esta tarea. Recarga la agenda para revisar la versión actual.',409);
 if(item.unknown_reference)fail('No encontramos la solicitud, ticket o propuesta vinculada.',404);
 return {task:safeItem(item)};
}

export const taskRatingSetup='Habilita las calificaciones ejecutando database/portal-task-ratings.sql en el SQL Editor de Supabase.';

async function agendaRatings(db,token,ids){
 if(!ids.length||!db.taskRatingsForAgenda)return [];
 try{
  const ratings=await db.taskRatingsForAgenda(token,ids);
  return Array.isArray(ratings)?ratings:[];
 }catch(error){
  if(error.portalCode==='PORTAL_DATABASE_SETUP_REQUIRED')return [];
  throw error;
 }
}

export async function readAgenda(db,query,{includeStaff=false,staffToken,owner=false}={}){
 const {from,to}=query;
 if(!validDate(from)||!validDate(to)||to<from||(Date.parse(to)-Date.parse(from))/86400000>40)fail('Selecciona un periodo de hasta 41 días.');
 const assignee=shortText(query.assignee??'',0,100,'Revisa el nombre del responsable.');
 const includeOverdue=query.overdue==='true'&&!!assignee;
 const [items,staff]=await Promise.all([
  db.agenda({from,to,assignee,includeOverdue}),
  includeStaff?db.staffDirectory():[]
 ]);
 const team=staff.filter(account=>account.active);
 const tasks=items.filter(item=>item.source==='task');
 const [compensation,ratings]=await Promise.all([
  staffToken&&db.taskCompensationForAgenda?agendaCompensation(db,staffToken,tasks.map(task=>task.id)):null,
  owner?agendaRatings(db,staffToken,tasks.filter(task=>task.status==='completed').map(task=>task.id)):[]
 ]);
 const payByTask=new Map((compensation||[]).map(item=>[item.task_id,item]));
 const ratingByTask=new Map(ratings.map(rating=>[rating.task_id,rating]));
 return {
  items:items.map(item=>({...safeItem(item),
   ...(payByTask.has(item.id)?{compensation:payByTask.get(item.id)}:{}),
   ...(ratingByTask.has(item.id)?{rating:ratingByTask.get(item.id)}:{})})),
  assignees:team.map(account=>account.name),
  ...(compensation&&owner?{compensationTeam:team.map(({id,name,title})=>({id,name,title}))}:{})
 };
}

export async function rateAgendaTask(db,token,{id,taskVersion,version,stars}){
 checkTaskVersion(id,taskVersion,1);
 checkTaskVersion(id,version);
 if(!Number.isInteger(stars)||stars<1||stars>5)fail('Elige una calificación de 1 a 5 estrellas.');
 const rating=await db.setTaskRating(token,id,taskVersion,version,stars);
 if(!rating)fail('No encontramos esa tarea.',404);
 if(rating.forbidden)fail('Solo el jefe puede calificar las tareas.',403);
 if(rating.not_completed)fail('La tarea debe estar completada para calificarla.',409);
 if(rating.conflict)fail('La tarea o su calificación cambió. Abre la tarea de nuevo para continuar.',409);
 if(rating.invalid_rating)fail('Elige una calificación de 1 a 5 estrellas.');
 return {rating};
}

export async function saveAgendaTask(db,data,{financeToken}={}){
 const {id,version,kind,priority,status,due_date,due_time='',tags}=data;
 checkTaskVersion(id,version);
 if(typeof kind!=='string'||typeof priority!=='string'||!Object.hasOwn(taskKinds,kind)||!Object.hasOwn(taskPriorities,priority)||!validTaskStatus(status))fail('Revisa el tipo, prioridad y estado.');
 if(!validDate(due_date)||typeof due_time!=='string'||due_time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(due_time))fail('Revisa la fecha y la hora.');
 if(!Array.isArray(tags)||tags.length>8)fail('Agrega hasta ocho etiquetas de 24 caracteres.');
 const labels=new Map();
 for(const value of tags){
  const label=shortText(value,1,24,'Cada etiqueta debe tener entre 1 y 24 caracteres.');
  if(label.includes(','))fail('Separa las etiquetas en campos distintos.');
  labels.set(label.toLowerCase(),label);
 }
 if(typeof data.description!=='string'||data.description.length>2000)fail('La descripción admite hasta 2000 caracteres.');
 const reference=shortText(data.link??'',0,60,'Revisa la referencia vinculada.').toUpperCase();
 const link=storageReference(reference);
 if(link&&!portalReferencePattern.test(link)&&!/^COT-\d{4,8}$/.test(link))fail('Usa una referencia de solicitud, ticket o propuesta válida.');
 const task={
  title:shortText(data.title,2,120,'Escribe un título de 2 a 120 caracteres.'),
  assignee:shortText(data.assignee,2,100,'Indica un responsable.'),
  description:data.description.trim(),kind,priority,status,due_date,due_time:due_time||null,tags:[...labels.values()],link
 };
 if(data.compensationAmount!==undefined&&data.compensationAmount!==''){
  if(!financeToken)fail('Solo el jefe puede fijar el importe de una tarea.',403);
  if(version!==0)fail('En una tarea existente, usa Importe y pago.');
  if(typeof data.staffId!=='string'||!uuid.test(data.staffId))fail('Selecciona una cuenta activa como responsable.');
  return savedTask(checkedFinance(await db.savePricedTask(financeToken,id,task,data.staffId,amountCents(data.compensationAmount))));
 }
 return savedTask(await db.saveTask(id,version,task));
}

export async function changeAgendaTask(db,data){
 const {id,version,operation,status}=data;
 checkTaskVersion(id,version,1);
 if(operation!=='delete'&&(operation!=='status'||!validTaskStatus(status))){
  fail('Selecciona una acción y un estado válidos para la tarea.');
 }
 const changes=operation==='delete'?{operation}:{operation,status};
 return savedTask(await db.saveTask(id,version,changes));
}
