import {taskFileLimit} from '../src/task-attachments.js';

const bucket='portal-task-files';
const uuidPattern='[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const uuid=new RegExp(`^${uuidPattern}$`,'i');
const fileKey=new RegExp(`^${uuidPattern}-[A-Za-z0-9_-]{1,340}$`);
const invalidName=/[\\/\u0000-\u001f\u007f]/u;
export const taskFileActions=['task-files','task-file-upload','task-file-confirm','task-file-download','task-file-delete'];
export const taskFileSetup='Habilita los archivos ejecutando database/portal-task-attachments.sql en el SQL Editor de Supabase.';

function fail(message,status=400){throw Object.assign(Error(message),{status,portalMessage:message});}

export function taskFileStorage(origin,headers,fetcher){
 const base=origin+'/storage/v1';
 async function request(path,body,method='POST'){
  let response;
  try{response=await fetcher(base+path,{method,redirect:'error',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});}
  catch{fail('No pudimos conectar con el almacenamiento de archivos. Inténtalo de nuevo.',503);}
  if(response.status===404&&method==='DELETE')return null;
  if(!response.ok){
   if(response.status===404){
    const detail=await response.json().catch(()=>null);
    if(/bucket/i.test(String(detail?.error)+' '+String(detail?.message)))fail(taskFileSetup,503);
    fail('El archivo ya no está disponible.',404);
   }
   fail('El almacenamiento de archivos no respondió correctamente. Inténtalo de nuevo.',503);
  }
  if(method!=='DELETE')return response.json().catch(()=>fail('No pudimos generar el enlace del archivo.',503));
 }

 async function signedPath(path,body,field){
  const result=await request(path,body);
  if(typeof result?.[field]!=='string'||!result[field].startsWith(path+'?'))fail('El almacenamiento no devolvió un enlace válido.',503);
  const url=new URL(base+result[field]);
  if(!url.searchParams.get('token'))fail('El almacenamiento no devolvió un enlace válido.',503);
  return url;
 }

 return {
  async signTaskUpload(path){return (await signedPath('/object/upload/sign/'+bucket+'/'+path,{},'url')).href;},
  async signTaskDownload(path,name){
   const url=await signedPath('/object/sign/'+bucket+'/'+path,{expiresIn:60},'signedURL');
   url.searchParams.set('download',name);
   return url.href;
  },
  async removeTaskFiles(prefixes){
   for(let offset=0;offset<prefixes.length;offset+=100){
    await request('/object/'+bucket,{prefixes:prefixes.slice(offset,offset+100)},'DELETE');
   }
  }
 };
}

function fileInfo({key,size}){
 if(typeof key!=='string'||!fileKey.test(key))return null;
 const name=Buffer.from(key.slice(37),'base64url').toString('utf8');
 if(!name||invalidName.test(name)||!Number.isSafeInteger(size)||size<1||size>taskFileLimit)return null;
 return {key,size,name};
}

export async function administerTaskFiles(db,action,input){
 const {taskId,key}=input;
 if(typeof taskId!=='string'||!uuid.test(taskId))fail('Selecciona una tarea válida.');
 const id=taskId.toLowerCase();
 if(action==='task-file-upload'){
  const name=typeof input.name==='string'?input.name.trim().normalize('NFC'):'';
  if(!name||Buffer.byteLength(name)>255||invalidName.test(name)||name==='.'||name==='..')fail('Revisa el nombre del archivo.');
  if(!Number.isSafeInteger(input.size)||input.size<1)fail('Selecciona un archivo con contenido.');
  if(input.size>taskFileLimit)fail('Cada archivo puede pesar hasta 50 MB.',413);
  if(typeof input.fileId!=='string'||!uuid.test(input.fileId))fail('Vuelve a seleccionar el archivo.');
  const key=input.fileId.toLowerCase()+'-'+Buffer.from(name).toString('base64url');
  const files=await db.taskAttachmentKeys(id,key);
  if(!files)fail('No encontramos esa tarea.',404);
  const existing=files.map(fileInfo).find(Boolean);
  if(existing){
   if(existing.size!==input.size)fail('Ya existe un archivo con esta referencia.',409);
   return {key,uploaded:true};
  }
  return {key,url:await db.signTaskUpload(id+'/'+key)};
 }
 if(action==='task-files'){
  const files=await db.taskAttachmentKeys(id,null);
  if(!files)fail('No encontramos esa tarea.',404);
  return {files:files.map(fileInfo).filter(Boolean)};
 }
 if(typeof key!=='string'||!fileKey.test(key))fail('Selecciona un archivo válido.');
 const files=await db.taskAttachmentKeys(id,key);
 const path=id+'/'+key;
 if(action==='task-file-confirm'){
  if(!files){
   await db.removeTaskFiles([path]);
   fail('La tarea se eliminó mientras se subía el archivo.',404);
  }
  const file=files.map(fileInfo).find(Boolean);
  if(!file)fail('La subida no se confirmó. Inténtalo de nuevo.',409);
  return {file};
 }
 if(!files)fail('No encontramos esa tarea.',404);
 if(action==='task-file-delete'){
  if(files.length)await db.removeTaskFiles([path]);
  return {deleted:true};
 }
 const file=files.map(fileInfo).find(Boolean);
 if(!file)fail('El archivo ya no está disponible.',404);
 return {url:await db.signTaskDownload(path,file.name)};
}

export async function removeDeletedTaskFiles(db,id){
 try{
  const files=await db.taskAttachmentKeys(id.toLowerCase(),null,true);
  if(files?.length)await db.removeTaskFiles(files.map(file=>id.toLowerCase()+'/'+file.key));
 }catch(error){
  if(error.portalCode==='PORTAL_DATABASE_SETUP_REQUIRED')return '';
  return 'Tarea eliminada. No pudimos retirar sus archivos del almacenamiento.';
 }
 return '';
}
