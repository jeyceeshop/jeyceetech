import {esc} from './portal-ui.js';
import {taskFileLimit} from './task-attachments.js';

const number=new Intl.NumberFormat('es-PA',{maximumFractionDigits:1});
function sizeLabel(size){
 if(size<1024)return size+' B';
 return size<1024*1024?number.format(size/1024)+' KB':number.format(size/(1024*1024))+' MB';
}

export const taskFilesField=`<section class="agenda-files" aria-labelledby="agenda-files-title">
 <h4 id="agenda-files-title">Archivos adjuntos</h4>
 <p id="agenda-files-help" class="form-note">Adjunta PDF, imágenes u otros archivos de referencia. Hasta 50 MB por archivo.</p>
 <label class="agenda-file-picker"><span>Seleccionar archivos</span>
  <input type="file" multiple aria-describedby="agenda-files-help" data-task-files-input>
 </label>
 <ul data-task-files-list></ul>
 <p class="form-note" role="status" data-task-files-status></p>
</section>`;

function uploadFile(url,file,onProgress){
 return new Promise((resolve,reject)=>{
  const upload=new XMLHttpRequest(),data=new FormData();
  data.append('cacheControl','0');
  data.append('file',file.slice(0,file.size,'application/octet-stream'),'archivo');
  const failed=()=>reject(Error('No pudimos subir el archivo. Inténtalo de nuevo.'));
  upload.open('PUT',url);
  upload.upload.onprogress=event=>{if(event.lengthComputable)onProgress(Math.floor(100*event.loaded/event.total));};
  upload.onload=()=>{
   if(upload.status>=200&&upload.status<300)resolve();
   else if(upload.status===413)reject(Error('Cada archivo puede pesar hasta 50 MB.'));
   else failed();
  };
  upload.onerror=upload.onabort=failed;
  upload.send(data);
 });
}

export function initAgendaFiles(section,{taskId,existing,request}){
 const input=section.querySelector('[data-task-files-input]');
 const list=section.querySelector('[data-task-files-list]');
 const status=section.querySelector('[data-task-files-status]');
 let saved=[],pending=[],busy=false,removing=false;

 function paint(){
  list.innerHTML=[...saved.map(file=>`<li><span>${esc(file.name)} <small>${sizeLabel(file.size)}</small></span>
   <div><button class="portal-small-button" type="button" data-file-download="${esc(file.key)}" aria-label="Descargar ${esc(file.name)}">Descargar</button>
   <button class="portal-small-button" type="button" data-file-delete="${esc(file.key)}" aria-label="Quitar ${esc(file.name)}">Quitar</button></div></li>`),
  ...pending.map(({id,file})=>`<li><span>${esc(file.name)} <small>${sizeLabel(file.size)} · Por subir</small></span>
   <button class="portal-small-button" type="button" data-file-cancel="${id}" aria-label="Quitar ${esc(file.name)}">Quitar</button></li>`)].join('');
  lock(busy);
 }

 function lock(value){
  busy=value;
  input.disabled=value;
  list.querySelectorAll('button').forEach(button=>button.disabled=value||removing);
 }

 if(existing){
  const loading='Cargando archivos…';
  status.textContent=loading;
  request('task-files',{taskId}).then(data=>{
   if(!section.isConnected)return;
   const byKey=new Map([...data.files,...saved].map(file=>[file.key,file]));
   saved=[...byKey.values()];
   if(status.textContent===loading)status.textContent='';
   paint();
  }).catch(error=>{if(status.textContent===loading)status.textContent=error.message;});
 }

 input.onchange=()=>{
  const selected=[...input.files];
  pending.push(...selected.filter(file=>file.size>0&&file.size<=taskFileLimit).map(file=>({id:crypto.randomUUID(),file})));
  const invalid=selected.filter(file=>file.size===0||file.size>taskFileLimit);
  input.value='';
  status.textContent=invalid.length?'Selecciona archivos con contenido y de hasta 50 MB. Se omitieron: '+invalid.map(file=>file.name).join(', '):'';
  paint();
 };

 list.onclick=async event=>{
  const button=event.target.closest('button');
  if(!button||busy||removing)return;
  const {fileCancel,fileDownload,fileDelete}=button.dataset;
  if(fileCancel){pending=pending.filter(item=>item.id!==fileCancel);paint();input.focus();return;}
  const file=saved.find(item=>item.key===(fileDownload||fileDelete));
  if(!file||fileDelete&&!confirm('¿Quitar «'+file.name+'» de la tarea?'))return;
  removing=true;
  lock(false);
  try{
   if(fileDownload){
    const {url}=await request('task-file-download',{},{taskId,key:file.key});
    const link=document.createElement('a');
    link.href=url;
    link.referrerPolicy='no-referrer';
    link.click();
   }else{
    await request('task-file-delete',{},{taskId,key:file.key});
    saved=saved.filter(item=>item.key!==file.key);
    status.textContent='Archivo eliminado.';
    paint();
    input.focus();
   }
  }catch(error){status.textContent=error.message;}
  finally{removing=false;lock(busy);}
 };

 async function save(){
  for(const {id,file} of [...pending]){
   try{
    status.textContent='Preparando '+file.name+'…';
    const data=await request('task-file-upload',{},{taskId,fileId:id,name:file.name,size:file.size});
    if(!data.uploaded)await uploadFile(data.url,file,percent=>{
     status.textContent=percent<100?'Subiendo '+file.name+' · '+percent+' %':'Confirmando '+file.name+'…';
    });
    const {file:stored}=await request('task-file-confirm',{},{taskId,key:data.key});
    saved=saved.filter(item=>item.key!==stored.key).concat(stored);
    pending=pending.filter(item=>item.id!==id);
    paint();
   }catch(error){
    status.textContent='«'+file.name+'». '+error.message;
    throw error;
   }
  }
  status.textContent='';
 }

 return {save,lock,focus:()=>input.focus(),queued:()=>pending.length};
}
