import {panamaDate} from './proposals.js';
import {addAgendaDays,closedTask} from './agenda-data.js';
// Fixture aislada: nunca consulta ni modifica APIs o datos reales.
const created=new Date().toISOString(),today=panamaDate();
const rows=[
 {reference:'JC-0001',kind:'order',name:'Marca de ejemplo',service:'Desarrollo web',plan:'Básico',price:261,status:'in_progress',content:'DATOS FICTICIOS. Web corporativa de 3 páginas para una marca de ejemplo.',assignee:'Equipo web',due_date:today},
 {reference:'JC-0002',kind:'order',name:'Proyecto de muestra',service:'Diseño gráfico',plan:'Pro',price:130.5,status:'waiting_client',content:'DATOS FICTICIOS. Campaña visual; falta recibir los textos aprobados.',assignee:'Equipo de diseño'},
 {reference:'JC-0003',kind:'ticket',name:'Cliente de demostración',service:'Soporte de un proyecto',plan:'',price:null,status:'received',content:'DATOS FICTICIOS. Consulta sobre una entrega de muestra.',assignee:''}
].map(e=>({email:'cliente@example.com',phone:'',company:'Empresa ficticia',coupon:'',recipient:'support@jeycee.shop',mail_status:'sent',due_date:null,archived_at:null,created_at:created,updated_at:created,version:1,...e}));
const threads=new Map(rows.map(e=>[e.reference,[{id:crypto.randomUUID(),author:'system',visibility:'public',body:'Solicitud ficticia para explorar el portal.',status:e.status,created_at:created}]]));
const tasks=[
 {id:crypto.randomUUID(),version:1,source:'task',title:'Revisar la portada con el cliente',description:'Presentar el avance y recoger comentarios.',assignee:'Equipo web',kind:'meeting',priority:'normal',status:'pending',due_date:today,due_time:'11:00',tags:['Desarrollo'],entry_reference:'JC-0001'},
 {id:crypto.randomUUID(),version:1,source:'task',title:'Solicitar materiales de la campaña',description:'',assignee:'Equipo de diseño',kind:'follow_up',priority:'high',status:'in_progress',due_date:addAgendaDays(today,-1),due_time:null,tags:['Diseño']}
];
export async function demoRequest(action,params={},data={}){
 if(action==='agenda'){
  const items=[...tasks.map(task=>({...task,quick_actions:true})),...rows.filter(row=>row.due_date).map(row=>({
   source:'request',title:row.service,kind:row.kind,status:row.status,assignee:row.assignee,
   due_date:row.due_date,entry_reference:row.reference,tags:[]
  }))];
  const assignee=params.assignee?.trim().toLowerCase();
  return {
   items:structuredClone(items.filter(item=>(!assignee||assignee===item.assignee.toLowerCase())
    &&(item.due_date>=params.from&&item.due_date<=params.to||
       params.overdue==='true'&&item.due_date<params.from&&!closedTask(item.status)))),
   assignees:['Equipo web','Equipo de diseño','Equipo comercial']
  };
 }
 if(action==='task-action'){
  const index=tasks.findIndex(task=>task.id===data.id);
  if(index<0)throw Error('Tarea de ejemplo no encontrada.');
  const task=tasks[index];
  if(task.version!==data.version)throw Error('Recarga la tarea de ejemplo.');
  if(data.operation==='delete')tasks.splice(index,1);
  else tasks[index]={...task,status:data.status,version:task.version+1};
  return {task:structuredClone(data.operation==='delete'?task:tasks[index])};
 }
 if(action==='task-save'){
  const existing=tasks.findIndex(task=>task.id===data.id);
  if(existing>=0&&tasks[existing].version!==data.version)throw Error('Recarga la tarea de ejemplo.');
  const {link,...draft}=data;
  const entry=link?rows.find(row=>row.reference===link.toUpperCase()):null;
  if(link&&!entry)throw Error('Referencia de ejemplo no encontrada.');
  const task={...draft,source:'task',version:data.version+1,entry_reference:entry?.reference||null};
  if(existing<0)tasks.push(task);else tasks[existing]=task;
  return {task:structuredClone(task)};
 }
 if(action==='list'){
  const inbox=rows.filter(entry=>!entry.archived_at);
  const filtered=rows.filter(entry=>Boolean(entry.archived_at)===(params.archived==='true')&&
   (!params.kind||entry.kind===params.kind)&&(!params.status||(params.status==='active'?!['completed','cancelled'].includes(entry.status):entry.status===params.status))&&
   (!params.search||[entry.reference,entry.name,entry.service].join(' ').toLowerCase().includes(params.search.toLowerCase())));
  return {entries:structuredClone(filtered), archiveAvailable:true, hasMore:false, stats:{
   orders:inbox.filter(entry=>entry.kind==='order').length,
   tickets:inbox.filter(entry=>entry.kind==='ticket').length,
   active:inbox.filter(entry=>!['completed','cancelled'].includes(entry.status)).length,
   waiting:inbox.filter(entry=>entry.status==='waiting_client').length,
   archived:rows.length-inbox.length
  }};
 }
 const e=rows.find(e=>e.reference===params.reference);if(!e)throw Error('Solicitud de ejemplo no encontrada.');
 if(action==='detail')return {entry:structuredClone(e),messages:structuredClone(threads.get(e.reference))};
 if(data.version!==e.version)throw Error('Recarga la solicitud de ejemplo.');
 if(action==='archive'||action==='restore'){
  e.archived_at=action==='archive'?new Date().toISOString():null;
  e.version++;
  return {entry:structuredClone(e)};
 }
 if(action==='update'){e.status=data.status;e.assignee=data.assignee;e.due_date=data.dueDate||null;threads.get(e.reference).push({id:crypto.randomUUID(),author:'staff',staff_name:data.staffName,staff_role:data.staffRole,visibility:'public',body:data.message||'Estado actualizado en la demostración.',status:e.status,created_at:new Date().toISOString()});}
 if(['reply','note'].includes(action))threads.get(e.reference).push({id:crypto.randomUUID(),author:'staff',staff_name:data.staffName,staff_role:data.staffRole,visibility:action==='note'?'internal':'public',body:data.message,created_at:new Date().toISOString()});
 e.version++;e.updated_at=new Date().toISOString();return {entry:structuredClone(e),notification:'not_requested'};
}
