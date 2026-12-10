import {dateLabel,esc} from './portal-ui.js';
import {displayReference} from './portal-data.js';
import {staffPermissions} from './staff-permissions.js';

const activityLabels={
 'owner-setup':'Activó las cuentas individuales',
 'staff-create':'Creó una cuenta',
 'staff-save':'Editó una cuenta',
 'staff-toggle':'Cambió el acceso de una cuenta',
 'staff-pin':'Renovó un PIN',
 update:'Actualizó una solicitud',
 archive:'Archivó una solicitud',
 restore:'Restauró una solicitud',
 reply:'Respondió al cliente',
 note:'Agregó una nota interna',
 'task-save':'Gestionó una tarea',
 'task-rating':'Calificó una tarea',
 'task-compensation':'Actualizó el importe de una tarea',
 'task-payment':'Registró un pago de tarea',
 'task-payment-reversed':'Cambió un pago de tarea a pendiente',
 'manual-payment-save':'Guardó un pago directo al equipo',
 'manual-payment-delete':'Eliminó un pago directo al equipo',
 'finance-entry-save':'Guardó un movimiento financiero',
 'finance-entry-delete':'Eliminó un movimiento financiero',
 'content-save':'Publicó contenido',
 'quote-save':'Guardó una propuesta',
 'quote-send':'Publicó una propuesta',
 'quote-resend':'Solicitó reenviar una propuesta',
 'quote-withdraw':'Retiró una propuesta',
 'quote-confirm-payment':'Confirmó un pago'
};

const identityFields=account=>`
 <label>Nombre completo<input name="name" autocomplete="off" required minlength="2" maxlength="80" value="${esc(account?.name)}"></label>
 <label>Cargo o departamento<input name="title" autocomplete="off" required minlength="2" maxlength="100" value="${esc(account?.title)}"></label>`;

function pinFields(label,{required=false}={}) {
 const attributes=`type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{6}" maxlength="6" ${required?'required':''}`;
 return `<div class="form-row">
  <label>${label}<input name="pin" ${attributes}></label>
  <label>Confirmar PIN<input name="confirmPin" ${attributes}></label>
 </div>
 ${required?'':'<p class="form-note">Deja ambos campos vacíos para generar un PIN de 6 dígitos automáticamente.</p>'}`;
}

function bindForm(container, work) {
 const form=container.querySelector('form');
 const status=container.querySelector('[role=status]');
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('[type=submit]');
  button.disabled=true;
  status.textContent='Guardando…';
  try{await work(Object.fromEntries(new FormData(form)),form);}
  catch(error){status.textContent=error.message;}
  finally{button.disabled=false;}
 };
 return form;
}

export function initStaffSetup(panel,request,onActivated,pinOnly) {
 panel.innerHTML=`<div class="admin-page-heading"><div><h1>Activa el acceso del equipo</h1>
  <p>Configura la cuenta del jefe para administrar los accesos mediante PIN.</p></div></div>
  ${pinOnly?`<div data-owner-flow><form data-portal-form>
   ${identityFields()}
   ${pinFields('PIN personal de 6 dígitos',{required:true})}
   <p class="form-note">Para tu PIN personal, elige una combinación que sea difícil de adivinar.</p>
   <label>Confirma la contraseña actual<input name="password" type="password" required maxlength="1024" autocomplete="current-password"></label>
   <label>Clave de activación de Supabase<input name="setupKey" type="password" required maxlength="48" autocomplete="off"></label>
   <p class="form-note">Usa la clave de un solo uso que devolvió el SQL Editor al ejecutar la migración de cuentas.</p>
   <p role="status"></p>
   <button class="button light" type="submit">Activar mi cuenta</button>
  </form></div>`:'<p class="portal-warning">Vuelve a ejecutar la versión actual de database/portal-staff-accounts.sql en Supabase y recarga el portal.</p>'}`;
 if(pinOnly)bindForm(panel.querySelector('[data-owner-flow]'),async data=>{
  let session;
  try{
   session=await request('staff-setup-finish',{},data);
  }catch(error){
   if(error.status&&![401,409,503].includes(error.status))throw error;
   const current=await request('session').catch(problem=>({mode:problem.mode}));
   if(current.profile?.owner)session=current;
   else if(current.mode==='pin')session=await request('login',{},{pin:data.pin}).catch(()=>{throw error;});
   else throw error;
  }
  await onActivated(session);
 });
}

export function initStaffPanel(panel,request) {
 panel.innerHTML=`<div class="admin-page-heading"><div><h1>Equipo</h1><p>Administra los accesos y consulta los movimientos del portal.</p></div></div>
  <div class="admin-detail-tabs" role="group" aria-label="Gestión del equipo">
   <button type="button" data-team-tab="accounts" aria-pressed="true">Cuentas</button>
   <button type="button" data-team-tab="activity" aria-pressed="false">Actividad</button>
  </div>
  <p role="status" data-team-status></p><div data-team-content></div>
  <dialog class="panel admin-signature-dialog" aria-labelledby="staff-dialog-title"><div data-staff-editor></div></dialog>`;
 const content=panel.querySelector('[data-team-content]'),status=panel.querySelector('[data-team-status]');
 const dialog=panel.querySelector('dialog'),editor=panel.querySelector('[data-staff-editor]');
 let view='accounts',page=0,revision=0;

 function openEditor(html) {
  editor.innerHTML=html;
  if(!dialog.open)dialog.showModal();
  editor.querySelector('[data-dismiss]').onclick=()=>dialog.close();
 }
 const closeButton=(label='Cerrar')=>`<button type="button" class="portal-small-button" data-dismiss>${label}</button>`;
 function showPin({profile,pin}){
  openEditor(`<h2 id="staff-dialog-title">PIN de ${esc(profile.name)}</h2>
   <div class="staff-credential">
    <div><strong>PIN</strong><code>${esc(pin)}</code></div>
   </div>
   <p>Comparte este PIN directamente con la persona. Solo se muestra en esta ventana.</p>
   ${closeButton()}`);
 }
 dialog.addEventListener('close',()=>editor.replaceChildren());

 function accountEditor(account) {
  const grants=account?.permissions??['requests','agenda'];
  openEditor(`<form data-portal-form>
   <h2 id="staff-dialog-title">${account?'Editar cuenta':'Nueva cuenta'}</h2>
   ${identityFields(account)}
   ${account?'':pinFields('PIN de 6 dígitos')}
   <fieldset class="staff-permissions"><legend>Permisos</legend>
    ${Object.entries(staffPermissions).map(([id,label])=>`
     <label class="portal-check"><input type="checkbox" name="permissions" value="${id}" ${grants.includes(id)?'checked':''}> ${label}</label>`).join('')}
   </fieldset>
   <p class="form-note">Propuestas incluye Solicitudes. Confirmar pagos incluye Propuestas.</p>
   <p role="status"></p>
   <div class="admin-signature-actions"><button type="submit" class="button light">${account?'Guardar cambios':'Crear cuenta'}</button>${closeButton('Cancelar')}</div>
  </form>`);
  bindForm(editor,async(data,form)=>{
   const permissions=new FormData(form).getAll('permissions');
   const result=await request(account?'staff-save':'staff-create',{},{...data,permissions,id:account?.id,version:account?.version});
   if(result.pin)showPin(result);
   else dialog.close();
   await load();
  });
 }

 function accountAction(account,action){
  const reset=action==='staff-pin';
  const label=reset?'Renovar PIN':account.active?'Desactivar cuenta':'Reactivar cuenta';
  openEditor(`<form data-portal-form><h2 id="staff-dialog-title">${label}</h2>
   <p>${esc(account.name)} · ${esc(account.title)}</p>
   <p>${reset?'Al guardar el nuevo PIN se cerrarán las sesiones activas.':account.active?'La cuenta perderá acceso al portal y se cerrarán sus sesiones.':'La cuenta podrá volver a entrar con su PIN vigente.'}</p>
   ${reset?pinFields('Nuevo PIN de 6 dígitos'):''}
   <p role="status"></p>
   <div class="admin-signature-actions"><button type="submit" class="button light">${label}</button>${closeButton('Cancelar')}</div>
  </form>`);
  bindForm(editor,async data=>{
   const result=await request(action,{},{...data,id:account.id,version:account.version,active:!account.active});
   if(result.pin)showPin(result);
   else dialog.close();
   await load();
  });
 }

 function showAccounts(accounts){
  content.innerHTML=`<div class="staff-list-heading"><h2>Cuentas del equipo</h2><button type="button" class="button light" data-add-staff>Nueva cuenta</button></div>
   <div class="staff-list">${accounts.map(account=>`<article class="staff-account">
    <div><h3>${esc(account.name)}</h3><p>${esc(account.title)}</p>
    <p class="staff-account-detail">${account.owner?'Jefe · Acceso completo':account.permissions.map(id=>esc(staffPermissions[id])).join(' · ')}</p></div>
    <div class="staff-account-actions"><span class="portal-badge">${account.active?'Activa':'Inactiva'}</span>
    ${account.owner?'':`<button type="button" class="portal-small-button" data-person="${esc(account.id)}" data-command="edit">Editar</button>
    <button type="button" class="portal-small-button" data-person="${esc(account.id)}" data-command="staff-pin">Renovar PIN</button>
    <button type="button" class="portal-small-button" data-person="${esc(account.id)}" data-command="staff-toggle">${account.active?'Desactivar':'Reactivar'}</button>`}
    </div>
   </article>`).join('')}</div>`;
  content.querySelector('[data-add-staff]').onclick=()=>accountEditor();
  content.querySelectorAll('[data-person]').forEach(button=>button.onclick=()=>{
   const account=accounts.find(person=>person.id===button.dataset.person);
   if(button.dataset.command==='edit')accountEditor(account);
   else accountAction(account,button.dataset.command);
  });
 }

 function showActivity(data){
  content.innerHTML=`<h2>Historial de actividad</h2>
   <div class="staff-list">${data.events.length?data.events.map(event=>`<article class="staff-account">
    <div><h3>${esc(activityLabels[event.action]||event.action)} · ${esc(displayReference(event.target))}</h3>
    <p>${esc(event.actor_name)} · ${esc(event.actor_title)}</p></div>
    <time datetime="${esc(event.created_at)}">${dateLabel(event.created_at)}</time>
   </article>`).join(''):'<p class="portal-empty">Todavía no hay movimientos en esta página.</p>'}</div>
   <div class="admin-pagination">
    <button type="button" class="portal-small-button" data-move="-1" ${page===0?'disabled':''}>Anterior</button>
    <button type="button" class="portal-small-button" data-move="1" ${!data.hasMore?'disabled':''}>Siguiente</button>
   </div>`;
  content.querySelectorAll('[data-move]').forEach(button=>button.onclick=()=>{
   page+=Number(button.dataset.move);
   load();
  });
 }

 async function load(){
  const current=++revision;
  status.textContent='Cargando…';
  try{
   if(view==='accounts'){
    const data=await request('staff-directory');
    if(current!==revision)return;
    showAccounts(data.accounts);
   }else{
    const data=await request('staff-history',{page:String(page)});
    if(current!==revision)return;
    showActivity(data);
   }
   status.textContent='';
  }catch(error){if(current===revision)status.textContent=error.message;}
 }

 panel.querySelectorAll('[data-team-tab]').forEach(button=>button.onclick=()=>{
  view=button.dataset.teamTab;
  page=0;
  content.replaceChildren();
  panel.querySelectorAll('[data-team-tab]').forEach(tab=>tab.setAttribute('aria-pressed',String(tab===button)));
  load();
 });
 return load;
}
