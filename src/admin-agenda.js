import './admin-agenda.css';
import {initAgendaFiles,taskFilesField} from './admin-agenda-files.js';
import {amountField,compensationStatus,editTaskCompensation,financeMoney} from './admin-finance.js';
import {addAgendaDays,agendaRange,closedTask,taskKinds,taskPriorities,taskStatuses} from './agenda-data.js';
import {panamaDate} from './proposals.js';
import {esc} from './portal-ui.js';
import {statusFor} from './portal-data.js';

const weekdayNames=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const dateFormat=new Intl.DateTimeFormat('es-PA',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const monthFormat=new Intl.DateTimeFormat('es-PA',{month:'long',year:'numeric',timeZone:'UTC'});
const dateText=day=>dateFormat.format(new Date(day+'T00:00:00Z'));
const normalized=value=>value.trim().toLocaleLowerCase('es-PA');
const options=(labels,value)=>Object.entries(labels).map(([id,label])=>`<option value="${id}" ${id===value?'selected':''}>${label}</option>`).join('');
const starValues=[1,2,3,4,5];

function taskAssignee(names,current,team=[]){
 if(!names.length){
  return `<label>Responsable<input name="assignee" list="agenda-owners" required minlength="2" maxlength="100" value="${esc(current)}"></label>`;
 }
 const options=[...new Set([...names,current].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 return `<label>Responsable<select name="assigneeChoice" required>
  <option value="">Selecciona un responsable</option>
  ${options.map(name=>{
   const members=team.filter(person=>normalized(person.name)===normalized(name));
   if(members.length>1)return members.map(person=>`<option value="staff:${esc(person.id)}" data-assignee="${esc(name)}"
    data-staff="${esc(person.id)}">${esc(name)} · ${esc(person.title)}</option>`).join('');
   return `<option value="name:${esc(name)}" data-assignee="${esc(name)}" data-staff="${esc(members[0]?.id)}"
    ${name===current?'selected':''}>${esc(name)}</option>`;
  }).join('')}
  <option value="manual">Otro responsable…</option>
 </select></label>
 <label hidden>Nombre del responsable<input name="assignee" minlength="2" maxlength="100" disabled></label>`;
}

function taskButtons(item,attachments){
 const id=esc(item.id),title=esc(item.title);
 const button=(action,label,style='')=>`<button class="portal-small-button ${style}" type="button"
  data-task="${id}" data-task-action="${action}" aria-label="${label} ${title}">${label}</button>`;
 const edit=button('','Editar')+(attachments?button('files','Archivos'):'');
 if(!item.quick_actions)return edit;
 const progress=closedTask(item.status)?button('pending','Reabrir'):`
  ${button('completed','Completar','agenda-complete')}
  ${item.status==='pending'?button('in_progress','Poner en curso'):''}`;
 return progress+edit+button('delete','Eliminar','agenda-delete');
}

function agendaItem(item,today,showReference,manageCompensation,attachments,isOwner){
 const task=item.source==='task';
 const canRate=isOwner&&task&&item.status==='completed';
 const ratingAction=item.rating?'Editar calificación':'Calificar';
 const reference=item.quote_number||item.entry_reference;
 const kind=task?taskKinds[item.kind]:item.kind==='ticket'?'Ticket':'Solicitud';
 const status=task?taskStatuses[item.status]:statusFor(item.status).label;
 const late=item.due_date<today&&!closedTask(item.status);
 return `<article class="agenda-item">
  <div class="agenda-item-main">
   <p class="agenda-meta">${esc(kind)}${item.due_time?' · '+esc(item.due_time.slice(0,5)):''}${reference?' · '+esc(reference):''}</p>
   <h4>${esc(item.title)}</h4>
   <p class="agenda-meta">${esc(item.assignee||'Sin responsable')} · ${esc(status)}${task?' · Prioridad '+esc(taskPriorities[item.priority]):''}</p>
   ${late?'<p class="agenda-late">Vencida</p>':''}
   ${item.tags.length?`<ul class="agenda-tags" aria-label="Etiquetas">${item.tags.map(tag=>`<li>${esc(tag)}</li>`).join('')}</ul>`:''}
   ${item.description?`<p class="agenda-description">${esc(item.description)}</p>`:''}
   ${item.compensation?`<p class="agenda-compensation"><strong>${financeMoney(item.compensation.amount_cents)}</strong>
    <span>· ${compensationStatus(item.compensation)}</span></p>`:''}
   ${canRate&&item.rating?`<p class="agenda-rating-summary"><span aria-hidden="true">${'★'.repeat(item.rating.stars)}<span class="agenda-rating-empty">${'★'.repeat(5-item.rating.stars)}</span></span>
    <span>${item.rating.stars} de 5 estrellas</span></p>`:''}
  </div>
  <div class="agenda-item-actions">
   ${task?taskButtons(item,attachments):''}
   ${task&&manageCompensation?`<button type="button" class="portal-small-button" data-task="${esc(item.id)}" data-compensation>Importe y pago</button>`:''}
   ${canRate?`<button type="button" class="portal-small-button" data-task="${esc(item.id)}" data-task-action="rate"
    aria-label="${item.rating?'Editar calificación de':'Calificar'} «${esc(item.title)}»">${ratingAction}</button>`:''}
   ${item.entry_reference&&showReference?`<button class="portal-small-button" type="button" data-agenda-reference="${esc(item.entry_reference)}">Ver ${item.kind==='ticket'?'ticket':'solicitud'}</button>`:''}
  </div>
 </article>`;
}

function agendaDays(range,totals,today,selected,mode){
 const blank=mode==='month'?(new Date(range.from+'T00:00:00Z').getUTCDay()+6)%7:0;
 let html=weekdayNames.map(day=>`<span class="agenda-weekday" aria-hidden="true">${day}</span>`).join('')+'<span aria-hidden="true"></span>'.repeat(blank);
 for(let day=range.from;day<=range.to;day=addAgendaDays(day,1)){
  const count=totals.get(day)||0;
  html+=`<button type="button" data-day="${day}" aria-pressed="${day===selected}" ${day===today?'aria-current="date"':''}
    aria-label="${dateText(day)} · ${count} ${count===1?'actividad':'actividades'}">
   <span>${Number(day.slice(-2))}</span>${count?`<small aria-hidden="true">${count}</small>`:''}
  </button>`;
 }
 return html;
}

export function initAdminAgenda(panel,{request,getStaffName,openRequest,isOwner=false,attachments=true}){
 const today=panamaDate();
 let mode='week',anchor=today,selected='',items=[],assignees=[],compensationTeam=null,revision=0,saving=false;
 const changingTasks=new Set();
 panel.innerHTML=`<div class="agenda-head">
  <div><h1>Agenda y tareas</h1><p>Organiza entregas, reuniones y seguimientos del equipo. Horario de Panamá.</p></div>
  <button type="button" class="button light" data-agenda-add>Nueva tarea</button>
 </div>
 <div class="admin-tabs agenda-modes" role="group" aria-label="Vista de agenda">
  <button type="button" class="portal-small-button" data-mode="week" aria-pressed="true">Semana</button>
  <button type="button" class="portal-small-button" data-mode="month" aria-pressed="false">Mes</button>
  <button type="button" class="portal-small-button" data-mode="mine" aria-pressed="false">Mi trabajo</button>
 </div>
 <div class="agenda-filters">
  <label>Responsable<input data-agenda-owner list="agenda-owners" maxlength="100" placeholder="Todos los responsables"></label>
  <datalist id="agenda-owners"></datalist>
  <label>Estado<select data-agenda-status><option value="">Todos</option><option value="open">Abiertas</option><option value="completed">Completadas</option><option value="cancelled">Canceladas</option></select></label>
  <label>Etiqueta<select data-agenda-tag><option value="">Todas</option></select></label>
 </div>
 <p class="form-note" data-agenda-mine-help hidden>Elige tu nombre para ver tu trabajo. Esta vista usa el responsable asignado.</p>
 <div class="agenda-period">
  <button type="button" class="portal-small-button" data-agenda-move="-1" aria-label="Periodo anterior">←</button>
  <h3 data-agenda-heading></h3>
  <button type="button" class="portal-small-button" data-agenda-move="1" aria-label="Periodo siguiente">→</button>
  <button type="button" class="portal-small-button" data-agenda-today>Hoy</button>
 </div>
 <div class="agenda-calendar" data-agenda-calendar></div>
 <section class="agenda-list" aria-label="Actividades">
  <div class="agenda-list-heading"><h3 data-agenda-list-title tabindex="-1">Actividades del periodo</h3><button type="button" class="portal-small-button" data-agenda-clear-day hidden>Ver todo el periodo</button></div>
  <p class="form-note" role="status" data-agenda-notice></p>
  <div data-agenda-items></div>
 </section>
 <dialog class="agenda-dialog" aria-labelledby="agenda-editor-title"><div data-agenda-editor></div></dialog>
 <dialog class="agenda-dialog" aria-labelledby="agenda-compensation-title" data-agenda-compensation-dialog></dialog>
 ${isOwner?'<dialog class="agenda-dialog" aria-labelledby="agenda-rating-title" data-agenda-rating-dialog></dialog>':''}`;

 const find=selector=>panel.querySelector(selector);
 const owner=find('[data-agenda-owner]'),status=find('[data-agenda-status]'),tag=find('[data-agenda-tag]');
 const notice=find('[data-agenda-notice]'),calendar=find('[data-agenda-calendar]');
 const list=find('[data-agenda-items]'),dialog=find('dialog');
 const period=find('.agenda-period'),heading=find('[data-agenda-heading]');
 const addTask=find('[data-agenda-add]');

 function filteredItems(){
  return items.filter(item=>(!owner.value.trim()||normalized(item.assignee)===normalized(owner.value))
   &&(!status.value||(status.value==='open'?!closedTask(item.status):status.value===item.status))
   &&(!tag.value||item.tags.some(label=>normalized(label)===tag.value)));
 }

 function paint(){
  const mine=mode==='mine',range=agendaRange(mode,anchor,today),entries=filteredItems();
  period.hidden=calendar.hidden=mine;
  find('[data-agenda-mine-help]').hidden=!mine;
  heading.textContent=mode==='month'?monthFormat.format(new Date(range.from+'T00:00:00Z')):dateText(range.from)+' al '+dateText(range.to);
  if(!mine){
   const totals=new Map();
   for(const item of entries)totals.set(item.due_date,(totals.get(item.due_date)||0)+1);
   calendar.innerHTML=agendaDays(range,totals,today,selected,mode);
  }
  find('[data-agenda-list-title]').textContent=mine?'Mi trabajo':selected?dateText(selected):'Actividades del periodo';
  find('[data-agenda-clear-day]').hidden=mine||!selected;
  if(mine&&!owner.value.trim()){
   list.innerHTML='<p class="portal-empty">Escribe el responsable para ver sus tareas de hoy, próximas y vencidas.</p>';
   return;
  }
  const sorted=entries.filter(item=>!selected||item.due_date===selected).sort((a,b)=>
   a.due_date.localeCompare(b.due_date)||(a.due_time||'').localeCompare(b.due_time||'')||a.title.localeCompare(b.title,'es'));
  if(!sorted.length){
   list.innerHTML='<p class="portal-empty">No hay actividades para esta vista.</p>';
   return;
  }
  const groups=new Map();
  for(const item of sorted){
   const key=!mine?item.due_date:item.due_date<today?'Vencidas':item.due_date===today?'Hoy':'Próximas';
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(item);
  }
  const order=mine?['Hoy','Próximas','Vencidas']:[...groups.keys()];
  const showCompensationActions=isOwner&&compensationTeam!==null;
  list.innerHTML=order.filter(key=>groups.has(key)).map(key=>{
   const cards=groups.get(key).map(item=>{
    const card=agendaItem(item,today,Boolean(openRequest),showCompensationActions,attachments,isOwner);
    return mine?`<div class="agenda-dated-item"><p class="agenda-meta">${dateText(item.due_date)}</p>${card}</div>`:card;
   }).join('');
   return `<section class="agenda-day-list"><h4>${mine?key:dateText(key)}</h4><div>${cards}</div></section>`;
  }).join('');
 }

 function refreshFilters(){
  const names=[...new Set([...assignees,...items.map(item=>item.assignee),getStaffName().trim(),owner.value.trim()].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  find('#agenda-owners').innerHTML=names.map(name=>`<option value="${esc(name)}"></option>`).join('');
  const labels=new Map(items.flatMap(item=>item.tags).map(label=>[normalized(label),label]));
  const previous=tag.value;
  if(previous&&!labels.has(previous))labels.set(previous,tag.selectedOptions[0].textContent);
  tag.innerHTML='<option value="">Todas</option>'+[...labels].sort(([a],[b])=>a.localeCompare(b,'es')).map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join('');
  tag.value=previous;
 }

 async function load({keepNotice=false,followUp=null}={}){
  const current=++revision,range=agendaRange(mode,anchor,today),assignee=owner.value.trim();
  if(!keepNotice)notice.textContent='Cargando agenda…';
  addTask.disabled=true;
  items=[];
  paint();
  try{
   const data=mode==='mine'&&!assignee?{items:[],assignees,compensationTeam}:await request('agenda',{
    ...range,...(mode==='mine'?{assignee,overdue:'true'}:{})
   });
   if(current!==revision)return;
   items=data.items;
   assignees=data.assignees||[];
   compensationTeam=data.compensationTeam??null;
   refreshFilters();
   paint();
   if(!keepNotice)notice.textContent='';
   if(followUp&&!panel.hidden&&!dialog.open)edit(null,false,followUp);
  }catch(error){
   if(current===revision)notice.textContent=error.message;
  }finally{
   if(current===revision)addTask.disabled=false;
  }
 }

 function edit(task,focusFiles=false,followUp=null){
  const props=task||{id:crypto.randomUUID(),version:0,title:'',description:'',assignee:owner.value.trim()||getStaffName().trim(),kind:'task',priority:'normal',status:'pending',due_date:selected||(mode==='mine'?today:anchor),due_time:'',tags:[]};
  if(followUp)Object.assign(props,{
   title:('Seguimiento · '+followUp.reference+' · '+followUp.service).slice(0,120),
   entry_reference:followUp.reference,kind:'follow_up',tags:['Comercial'],due_date:today,
   assignee:followUp.assignee||getStaffName().trim()
  });
  let version=props.version,lastSaved,finished=false;
  find('[data-agenda-editor]').innerHTML=`<form data-portal-form>
   <h3 id="agenda-editor-title">${task?'Editar tarea':'Nueva tarea'}</h3>
   <label>Título<input name="title" required minlength="2" maxlength="120" value="${esc(props.title)}"></label>
   ${taskAssignee(assignees,props.assignee,!task&&isOwner?compensationTeam??[]:[])}
   ${!task&&isOwner?amountField('Importe a pagar (USD, opcional)','',{name:'compensationAmount',required:false}):''}
   <div class="form-row">
    <label>Fecha<input name="due_date" type="date" required value="${esc(props.due_date)}"></label>
    <label>Hora en Panamá (opcional)<input name="due_time" type="time" value="${esc(props.due_time?.slice(0,5))}"></label>
   </div>
   <div class="agenda-editor-options">
    <label>Tipo<select name="kind">${options(taskKinds,props.kind)}</select></label>
    <label>Prioridad<select name="priority">${options(taskPriorities,props.priority)}</select></label>
    <label>Estado<select name="status">${options(taskStatuses,props.status)}</select></label>
   </div>
   <label>Etiquetas separadas por coma<input name="tags" maxlength="210" placeholder="Comercial, Diseño, Desarrollo…" value="${esc(props.tags.join(', '))}"></label>
   <label>Referencia vinculada (opcional)<input name="link" maxlength="60" placeholder="JC-0001 o COT-0001" value="${esc(props.quote_number||props.entry_reference||'')}"></label>
   <label>Descripción<textarea name="description" rows="3" maxlength="2000">${esc(props.description)}</textarea></label>
   ${attachments?taskFilesField:''}
   <p role="status" data-agenda-editor-notice></p>
   <div class="agenda-editor-actions">
    <button type="submit" class="button light">Guardar tarea</button>
    <button type="button" class="portal-small-button" data-agenda-dismiss>Cancelar</button>
   </div>
  </form>`;
  const form=dialog.querySelector('form'),save=form.querySelector('[type="submit"]'),cancel=form.querySelector('[data-agenda-dismiss]');
  const files=attachments?initAgendaFiles(form.querySelector('.agenda-files'),{taskId:props.id,existing:Boolean(task),request}):null;
  const choice=form.elements.assigneeChoice,manual=form.elements.assignee;
  if(choice)choice.onchange=()=>{
   const custom=choice.value==='manual';
   manual.disabled=!custom;
   manual.required=custom;
   manual.parentElement.hidden=!custom;
   if(custom)manual.focus();
  };
  cancel.onclick=()=>dialog.close();
  dialog.onclose=()=>{
   if(lastSaved&&!finished){notice.textContent='Tarea guardada.';load({keepNotice:true});}
  };
  form.onsubmit=async event=>{
   event.preventDefault();
   if(saving)return;
   const {assigneeChoice,...values}=Object.fromEntries(new FormData(form));
   const message=form.querySelector('[data-agenda-editor-notice]');
   const selectedAssignee=choice?.selectedOptions[0];
   const assignee=assigneeChoice&&assigneeChoice!=='manual'?selectedAssignee.dataset.assignee:values.assignee;
   const staffId=selectedAssignee?.dataset.staff;
   if(version===0&&values.compensationAmount&&!compensationTeam){
    message.textContent='Ejecuta database/portal-finances.sql en Supabase para guardar importes.';
    return;
   }
   if(version===0&&values.compensationAmount&&!staffId){
    message.textContent='Selecciona una cuenta activa del equipo para guardar el importe.';
    return;
   }
   const tags=values.tags.split(',').map(label=>label.trim()).filter(Boolean);
   if(tags.length>8||tags.some(label=>label.length>24)){message.textContent='Agrega hasta ocho etiquetas de 24 caracteres.';return;}
   const payload={...values,assignee,tags,staffId,id:props.id};
   const signature=JSON.stringify({...payload,compensationAmount:undefined});
   const controls=[...form.querySelectorAll('input,select,textarea')].filter(field=>!field.disabled);
   const count=files?.queued()||0;
   saving=save.disabled=cancel.disabled=true;
   controls.forEach(field=>field.disabled=true);
   files?.lock(true);
   message.textContent='Guardando…';
   try{
    if(lastSaved!==signature){
     const {task:updated}=await request('task-save',{}, {...payload,version,compensationAmount:version===0?values.compensationAmount:undefined});
     version=updated.version;
     lastSaved=signature;
     const amount=form.elements.compensationAmount;
     if(amount)amount.parentElement.hidden=true;
     if(mode!=='mine'){anchor=updated.due_date;selected=updated.due_date;}
    }
    if(count){message.textContent='Tarea guardada. Subiendo archivos…';await files.save();}
    finished=true;
    dialog.close();
    notice.textContent=count===1?'Tarea guardada con su archivo adjunto.':count?'Tarea guardada con sus archivos adjuntos.':'Tarea guardada.';
    await load({keepNotice:true});
    find('[data-agenda-add]').focus();
   }catch(error){message.textContent=lastSaved===signature?'Tarea guardada. Pulsa «Guardar tarea» para reintentar los archivos pendientes.':error.message;}
   finally{
    controls.forEach(field=>field.disabled=false);
    files?.lock(false);
    saving=save.disabled=cancel.disabled=false;
   }
  };
  dialog.showModal();
  if(focusFiles&&files)files.focus();else form.elements.title.focus();
 }

 function rateTask(task){
  const ratingDialog=find('[data-agenda-rating-dialog]');
  ratingDialog.innerHTML=`<form data-portal-form>
   <h3 id="agenda-rating-title">Calificar tarea</h3>
   <p class="agenda-rating-task">${esc(task.title)} · ${esc(task.assignee)}</p>
   <fieldset class="agenda-rating-field">
    <legend>Calificación de 1 a 5 estrellas</legend>
    <div class="agenda-rating-choices">${starValues.map(value=>`<label>
     <input type="radio" name="stars" value="${value}" aria-label="${value===1?'1 estrella':value+' estrellas'}" required ${value===task.rating?.stars?'checked':''}>
     <span aria-hidden="true">★</span></label>`).join('')}</div>
   </fieldset>
   <p class="form-note" role="status"></p>
   <div class="agenda-editor-actions">
    <button class="button light" type="submit">Guardar calificación</button>
    <button class="portal-small-button" type="button" data-rating-close>Cancelar</button>
   </div>
  </form>`;
  const form=ratingDialog.querySelector('form'),radios=[...form.querySelectorAll('input')];
  const save=form.querySelector('[type="submit"]'),close=form.querySelector('[data-rating-close]');
  const message=form.querySelector('[role="status"]');
  let busy=false,stale=false;
  function paintStars(){
   const selected=Number(form.elements.stars.value);
   for(const radio of radios)radio.parentElement.toggleAttribute('data-filled',Number(radio.value)<=selected);
   message.textContent=selected?selected+' de 5 estrellas':'';
  }
  form.onchange=paintStars;
  close.onclick=()=>ratingDialog.close();
  ratingDialog.oncancel=event=>{if(busy)event.preventDefault();};
  form.onsubmit=async event=>{
   event.preventDefault();
   if(busy||stale)return;
   const stars=Number(form.elements.stars.value);
   busy=save.disabled=close.disabled=true;
   radios.forEach(radio=>radio.disabled=true);
   message.textContent='Guardando calificación…';
   try{
    await request('task-rating',{},{id:task.id,taskVersion:task.version,version:task.rating?.version??0,stars});
    ratingDialog.close();
    notice.textContent='Calificación guardada.';
    await load({keepNotice:true});
    (list.querySelector(`[data-task="${task.id}"][data-task-action="rate"]`)||find('[data-agenda-list-title]')).focus();
   }catch(error){
    message.textContent=error.message;
    stale=error.status===404||error.status===409;
    if(stale)await load({keepNotice:true});
   }finally{
    busy=close.disabled=false;
    save.disabled=stale;
    radios.forEach(radio=>radio.disabled=stale);
   }
  };
  paintStars();
  ratingDialog.showModal();
  (radios.find(radio=>radio.checked)||radios[0]).focus();
 }

 async function changeTask(task,action,button){
  const deleting=action==='delete';
  if(deleting&&!confirm('¿Eliminar la tarea «'+task.title+'»?'))return;
  const restoreFocus=document.activeElement===button;
  changingTasks.add(task.id);
  button.disabled=true;
  notice.textContent=deleting?'Eliminando tarea…':'Actualizando tarea…';
  try{
   const result=await request('task-action',{},{
    id:task.id,version:task.version,operation:deleting?'delete':'status',status:deleting?undefined:action
   });
   notice.textContent=result.warning||{
    delete:'Tarea eliminada.',
    pending:'Tarea reabierta.',
    in_progress:'Tarea en curso.',
    completed:'Tarea completada.'
   }[action];
   await load({keepNotice:true});
   if(restoreFocus)(list.querySelector(`[data-task="${task.id}"]`)||find('[data-agenda-list-title]')).focus();
  }catch(error){
   notice.textContent=error.message;
   if(error.status===404||error.status===409)await load({keepNotice:true});
  }finally{
   changingTasks.delete(task.id);
   button.disabled=false;
  }
 }

 dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
 addTask.onclick=()=>edit();
 panel.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{
  if(mode===button.dataset.mode)return;
  mode=button.dataset.mode;selected='';
  if(mode==='mine'){owner.value=getStaffName().trim()||owner.value;status.value='open';}
  else{owner.value='';status.value='';}
  panel.querySelectorAll('[data-mode]').forEach(control=>control.setAttribute('aria-pressed',String(control===button)));
  load();
 });
 panel.querySelectorAll('[data-agenda-move]').forEach(button=>button.onclick=()=>{
  const offset=Number(button.dataset.agendaMove);
  if(mode==='week')anchor=addAgendaDays(anchor,offset*7);
  else{
   const date=new Date(anchor.slice(0,7)+'-01T00:00:00Z');
   date.setUTCMonth(date.getUTCMonth()+offset);
   anchor=date.toISOString().slice(0,10);
  }
  selected='';load();
 });
 find('[data-agenda-today]').onclick=()=>{anchor=today;selected=today;load();};
 owner.addEventListener('change',()=>{if(mode==='mine')load();else paint();});
 for(const input of [status,tag])input.addEventListener('change',paint);
 calendar.addEventListener('click',event=>{
  const button=event.target.closest('[data-day]');
  if(!button)return;
  selected=selected===button.dataset.day?'':button.dataset.day;
  paint();
  calendar.querySelector(`[data-day="${button.dataset.day}"]`).focus();
 });
 find('[data-agenda-clear-day]').onclick=()=>{selected='';paint();calendar.querySelector('button')?.focus();};
 list.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.task){
   const task=items.find(item=>item.id===button.dataset.task);
   if(!task||changingTasks.has(task.id))return;
   if(button.hasAttribute('data-compensation')){
    editTaskCompensation(find('[data-agenda-compensation-dialog]'),{task,team:compensationTeam,request,onSaved:()=>{
     notice.textContent='Importe o pago guardado.';
     return load({keepNotice:true});
    }});
   }else if(button.dataset.taskAction==='rate')rateTask(task);
   else if(button.dataset.taskAction==='files')edit(task,true);
   else if(button.dataset.taskAction)changeTask(task,button.dataset.taskAction,button);
   else edit(task);
  }
  if(button.dataset.agendaReference)openRequest(button.dataset.agendaReference);
 });
 return load;
}
