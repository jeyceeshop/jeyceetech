import {administerImpulsa} from './impulsa.js';
import {salesAccess,stages} from '../src/sales-data.js';
import {randomUUID} from 'node:crypto';
import {readAgenda,saveAgendaTask,changeAgendaTask,rateAgendaTask,taskRatingSetup} from './agenda.js';
import {changeFinance,checkedFinance,readFinance} from './finance.js';
import {publishedContent} from './content.js';
import {contentPatch,resolveContent} from '../src/content-schema.js';
import {administerQuote} from './proposals.js';
import {adminConfigurationIssues,adminToken,passwordMatches,sessionValue,isAdmin,sessionCookie,sameOrigin,readJson,privateHeaders} from './admin-auth.js';
import {makePortalStore,portalConfigurationIssues,requestIp,adminEntry,trackingLink} from './portal-store.js';
import {activateOwner,changeStaff,sessionHash,staffLogin} from './staff-accounts.js';
import {canAccess} from '../src/staff-permissions.js';
import {notifyPortal} from './portal-email.js';
import {administerTaskFiles,removeDeletedTaskFiles,taskFileActions,taskFileSetup} from './task-attachments.js';
import {serviceStatuses,portalReferencePattern,storageReference,displayReference} from '../src/portal-data.js';
const financeActions=['finance','finance-entry-save','finance-entry-delete','task-compensation','task-payment','finance-payment-options','finance-payment-register','finance-manual-payment-save','finance-manual-payment-delete'];
const financeSetupMessage='Ejecuta database/portal-finances.sql en Supabase para habilitar las ganancias y el control financiero.';
const archiveActions = ['archive','restore'];
const archiveSetupMessage = 'Ejecuta database/portal-request-archive.sql en Supabase para habilitar el archivo de solicitudes.';
const teamActions = ['staff-create','staff-save','staff-toggle','staff-pin'];
const pinSetupMessage = 'Ejecuta la versión actual de database/portal-staff-accounts.sql en Supabase para habilitar el acceso con PIN.';

function requiredPermission(action) {
 if (['list','detail','update','reply','note',...archiveActions].includes(action)) return 'requests';
 if (['agenda','task-save','task-action',...taskFileActions].includes(action)) return 'agenda';
 if (['content','content-save'].includes(action)) return 'content';
 if (action === 'quote-confirm-payment') return 'payments';
 if (action.startsWith('quote')) return 'proposals';
 return null;
}

async function accessState(db, hash) {
 if (!db.staffAccess) return {installed:false, configured:false, profile:null};
 try {
  return {installed:true, ...(await db.staffAccess(hash))};
 } catch (error) {
  if (error.portalCode === 'PORTAL_DATABASE_SETUP_REQUIRED') return {installed:false, configured:false, profile:null};
  throw error;
 }
}

export function makeAdminHandler({env=process.env,store,transportFactory,notifier=notifyPortal}={}){return async function(req,res){
 privateHeaders(res);const send=(status,body)=>res.status(status).json(body);const action=String(req.query?.action||'session');
 if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return send(405,{error:'Método no permitido.'});}
 if(req.method==='POST'&&!sameOrigin(req))return send(403,{error:'Origen de solicitud no permitido.'});
 const issues=[...portalConfigurationIssues(env),...adminConfigurationIssues(env)];
 if(issues.length)return send(503,{configured:false,code:'PORTAL_CONFIGURATION_REQUIRED',issues,error:'Falta completar la configuración:\n'+issues.map(issue=>'• '+issue.message).join('\n')+'\nCorrige estas variables en Vercel → Production y haz Redeploy.'});
 const base=store||makePortalStore(env);
 let activating=false;
 try{
  const token=adminToken(req), hash=token?sessionHash(token,env):null;
  const {installed,configured,profile,pin_only:pinOnly}=await accessState(base,hash);
  const legacy=!configured&&isAdmin(req,env);
  const session={authenticated:Boolean(profile||legacy),mode:configured?'pin':'legacy',setupAvailable:installed&&!configured,pinOnly:pinOnly===true,profile};
  if(action==='session'&&req.method==='GET')return send(session.authenticated?200:401,session);
  if(action==='login'&&req.method==='POST'){
   const data=readJson(req);
   if(configured){
    if(!pinOnly)return send(503,{error:pinSetupMessage});
    const access=await staffLogin(base,data,env,requestIp(req));
    res.setHeader('Set-Cookie',sessionCookie(req,env,access.token));
    return send(200,{...session,authenticated:true,profile:access.profile});
   }
   await base.limit('admin-login',requestIp(req),5,900);await base.limit('admin-login-global','all',100,900);
   if(!passwordMatches(data.password,env))return send(401,{error:'Contraseña incorrecta.'});
   res.setHeader('Set-Cookie',sessionCookie(req,env,sessionValue(env)));
   return send(200,{...session,authenticated:true});
  }
  if(!session.authenticated)return send(401,{error:'La sesión expiró. Vuelve a iniciar sesión.'});
  if(action==='logout'&&req.method==='POST'){
   readJson(req);
   if(profile)await base.closeStaffSession(hash);
   res.setHeader('Set-Cookie',sessionCookie(req,env));
   return send(200,{authenticated:false});
  }

  if(action==='staff-setup-finish'&&req.method==='POST'){
   if(!legacy||!installed)return send(403,{error:'La activación inicial del equipo no está disponible.'});
   if(!pinOnly)return send(503,{error:pinSetupMessage});
   const data=readJson(req);
   activating=true;
   await base.limit('staff-setup-ip',requestIp(req),8,900);
   await base.limit('staff-setup-global','all',15,900);
   if(!passwordMatches(data.password,env))return send(401,{error:'Contraseña incorrecta.'});
   const access=await activateOwner(base,data,env);
   res.setHeader('Set-Cookie',sessionCookie(req,env,access.token));
   return send(200,{authenticated:true,mode:'pin',setupAvailable:false,pinOnly:true,profile:access.profile});
  }

  if(action==='staff-directory'||action==='staff-history'||teamActions.includes(action)){
   if(!profile?.owner)return send(403,{error:'Gestionar el equipo requiere la cuenta del jefe.'});
   if(action==='staff-directory'&&req.method==='GET')return send(200,{accounts:await base.staffDirectory()});
   if(action==='staff-history'&&req.method==='GET'){
    const page=Math.max(0,Math.min(10000,parseInt(req.query?.page,10)||0));
    const events=await base.staffHistory(page);
    return send(200,{events:events.slice(0,50),page,hasMore:events.length>50});
   }
   if(teamActions.includes(action)&&req.method==='POST'){
    if(!pinOnly)return send(503,{error:pinSetupMessage});
    return send(200,await changeStaff(base,hash,action,readJson(req),env));
   }
   return send(405,{error:'Acción o método no permitido.'});
  }

  if(action==='impulsa'){
   if(!profile?.owner)return send(403,{error:'Solo la cuenta del jefe puede administrar Impulsa.'});
   if(req.method!=='POST')return send(405,{error:'Se requiere POST.'});
   try{return send(200,await administerImpulsa(base,hash,readJson(req,65000),env,transportFactory));}
   catch(error){
    if(error.portalCode==='PORTAL_DATABASE_SETUP_REQUIRED')return send(503,{error:'Instala database/impulsa.sql en Supabase.'});
    throw error;
   }
  }
  if(financeActions.includes(action)){
   if(!profile)return send(403,{error:'Las ganancias requieren una cuenta individual del equipo.'});
   if(action==='finance'&&req.method==='GET')return send(200,await readFinance(base,hash,req.query));
   if(action==='finance-payment-options'&&req.method==='GET'){
    if(!profile.owner)return send(403,{error:'Solo el jefe puede consultar los pagos del equipo.'});
    return send(200,checkedFinance(await base.financePaymentOptions(hash)));
   }
   if(!['finance','finance-payment-options'].includes(action)&&req.method==='POST'){
    if(!profile.owner)return send(403,{error:'Solo el jefe puede registrar importes, pagos y movimientos.'});
    return send(200,await changeFinance(base,hash,action,readJson(req)));
   }
   return send(405,{error:'Acción o método no permitido.'});
  }

  if(action==='sales'){
   if(req.method!=='GET')return send(405,{error:'Método no permitido.'});
   if(!salesAccess(profile))return send(403,{error:'Se requieren permisos de solicitudes y propuestas.'});
   const {month='',stage='',page='0'}=req.query;
   if(typeof month!=='string'||(month&&!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))||
      typeof stage!=='string'||(stage&&!Object.hasOwn(stages,stage)&&stage!=='attention')||
      typeof page!=='string'||!/^\d{1,6}$/.test(page)||Number(page)>100000){
    return send(400,{error:'Revisa los filtros comerciales.'});
   }
   try{
    const result=await base.salesPipeline(hash,month?month+'-01':null,stage,Number(page));
    if(result.forbidden)return send(403,{error:'Acceso comercial no disponible.'});
    return send(200,{...result,entries:result.entries.map(e=>({...e,reference:displayReference(e.reference)}))});
   }catch(error){
    if(error.portalCode==='PORTAL_DATABASE_SETUP_REQUIRED')return send(503,{error:'Falta instalar database/portal-sales.sql en la base de datos del entorno.'});
    throw error;
   }
  }
  const permission=requiredPermission(action);
  if(permission&&!canAccess(profile,permission))return send(403,{error:'Tu cuenta no tiene acceso a esta opción.'});
  const db=profile?{...base,...base.asStaff(hash)}:base;
  const signature=profile?{staffName:profile.name,staffRole:profile.title}:null;
  if(action==='list'&&req.method==='GET'){
   const kind=['order','ticket'].includes(req.query?.kind)?req.query.kind:'',status=req.query?.status==='active'||serviceStatuses.some(s=>s.id===req.query?.status)?req.query.status:'';
   const rawSearch=String(req.query?.search||'').replace(/[^\p{L}\p{N} @._+-]/gu,'').slice(0,80),search=/^(?:JC-)?\d{4,8}$/i.test(rawSearch)?storageReference(rawSearch.toUpperCase()):rawSearch,page=Math.max(0,Math.min(10000,parseInt(req.query?.page,10)||0));
   const archived=req.query?.archived==='true',stats=await db.stats();
   const archiveAvailable=Number.isInteger(stats.archived);
   if(archived&&!archiveAvailable)return send(503,{error:archiveSetupMessage});
   const list=await db.list({kind,status,search,page,archived,archiveAvailable});
   return send(200,{...list,entries:list.entries.map(adminEntry),stats,page,archiveAvailable});
  }
  if(action==='agenda'&&req.method==='GET')return send(200,await readAgenda(db,req.query,{includeStaff:installed,staffToken:profile?hash:null,owner:profile?.owner}));
  if(action==='task-rating'){
   if(req.method!=='POST')return send(405,{error:'Método no permitido.'});
   if(!profile?.owner)return send(403,{error:'Solo el jefe puede calificar las tareas.'});
   return send(200,await rateAgendaTask(db,hash,readJson(req)));
  }
  if(action==='task-save'&&req.method==='POST')return send(200,await saveAgendaTask(db,readJson(req),{financeToken:profile?.owner?hash:null}));
  if(action==='task-action'&&req.method==='POST'){
   const data=readJson(req),result=await changeAgendaTask(db,data);
   const warning=data.operation==='delete'?await removeDeletedTaskFiles(db,result.task.id):'';
   return send(200,warning?{...result,warning}:result);
  }
  if(taskFileActions.includes(action)){
   if(req.method!==(action==='task-files'?'GET':'POST'))return send(405,{error:'Acción o método no permitido.'});
   return send(200,await administerTaskFiles(db,action,action==='task-files'?req.query:readJson(req)));
  }
  if(action==='content'&&req.method==='GET')return send(200,await publishedContent({env,store:db}));
  if(action==='content-save'&&req.method==='POST'){
   const data=readJson(req,550000);if(!Number.isInteger(data.version)||data.version<0)return send(400,{error:'Recarga el editor de contenido.'});
   const current=await publishedContent({env,store:db});if(current.setupRequired)return send(503,{error:'Activa las nuevas funciones ejecutando database/admin-proposals-content.sql en el SQL Editor de Supabase.'});
   if(current.version!==data.version)return send(409,{error:'El contenido cambió en otra sesión. Recarga el editor antes de publicar.'});
   const document=contentPatch(current.content,data.section,data.id,data.value);return send(200,resolveContent(await db.publishContent(data.version,document)));
  }
  const reference=storageReference(String(req.query?.reference||'').trim().toUpperCase());if(!portalReferencePattern.test(reference))return send(400,{error:'Referencia no válida.'});
  if(action==='detail'&&req.method==='GET'){const entry=await db.find(reference);if(!entry)return send(404,{error:'No encontramos esa solicitud.'});return send(200,{entry:adminEntry(entry),messages:await db.messages(reference)});}
  if(req.method==='POST'&&archiveActions.includes(action)){
   const data=readJson(req);
   if(!Number.isInteger(data.version)||data.version<1||data.version>2147483646)return send(400,{error:'Recarga la solicitud antes de moverla.'});
   const current=await db.find(reference);
   if(!current)return send(404,{error:'No encontramos esa solicitud.'});
   if(!Object.hasOwn(current,'archived_at'))return send(503,{error:archiveSetupMessage});
   const entry=await db.action(reference,data.version,action,{});
   return entry?send(200,{entry:adminEntry(entry)}):send(404,{error:'No encontramos esa solicitud.'});
  }
  if(req.method==='GET'&&action==='quotes')return send(200,{quotes:await db.quotes(reference)});
  if(req.method==='POST'&&['quote-save','quote-send','quote-resend','quote-withdraw','quote-confirm-payment'].includes(action))return send(200,await administerQuote(action,reference,{...readJson(req,70000),...signature},{db,env,notifier}));
  if(req.method!=='POST'||!['update','reply','note'].includes(action))return send(405,{error:'Acción o método no permitido.'});
  const data={...readJson(req),...signature};if(!Number.isInteger(data.version)||data.version<1)return send(400,{error:'Recarga el registro antes de modificarlo.'});
  let payload={};
  const message=typeof data.message==='string'?data.message.trim():'';
  if(message.length>3000)return send(400,{error:'El mensaje admite hasta 3000 caracteres.'});
  if(action==='update'){
   if(!serviceStatuses.some(s=>s.id===data.status)||typeof data.assignee!=='string'||data.assignee.length>100||typeof data.dueDate!=='string'||data.dueDate&&!/^\d{4}-\d{2}-\d{2}$/.test(data.dueDate)||data.dueDate&&(!Number.isFinite(Date.parse(data.dueDate+'T00:00:00Z'))||new Date(data.dueDate+'T00:00:00Z').toISOString().slice(0,10)!==data.dueDate))return send(400,{error:'Revisa el estado, responsable y fecha objetivo.'});
   payload={status:data.status,assignee:data.assignee.trim(),dueDate:data.dueDate,message};
  }else{if(!message)return send(400,{error:'Escribe un mensaje.'});payload={message};}
  if(action!=='note'){
   if(typeof data.staffName!=='string'||data.staffName.trim().length<2||data.staffName.length>80||typeof data.staffRole!=='string'||data.staffRole.trim().length<2||data.staffRole.length>100||/[\r\n]/.test(data.staffName+data.staffRole))return send(400,{error:'Indica tu nombre y cargo para identificar la atención al cliente.'});
  }
  payload.staffName=typeof data.staffName==='string'?data.staffName.trim().slice(0,80):'';payload.staffRole=typeof data.staffRole==='string'?data.staffRole.trim().slice(0,100):'';
  const entry=await db.action(reference,data.version,action,payload);if(!entry)return send(404,{error:'No encontramos esa solicitud.'});
  let notification='not_requested';
  if(data.notify===true&&action!=='note'){
   const link=trackingLink(env,reference);
   const text=message||'Actualizamos el estado de tu solicitud a: '+serviceStatuses.find(s=>s.id===entry.status).label+'. Revisa el historial con tu número de solicitud: '+link;
   try{notification=await notifier(entry,text,{env,trackingUrl:link,staffName:payload.staffName,staffRole:payload.staffRole});}catch{notification='failed';}
  }
  return send(200,{entry:adminEntry(entry),notification});
 }catch(error){
  if(error.portalCode==='PORTAL_DATABASE_SETUP_REQUIRED'){
   if(financeActions.includes(action))error.portalMessage=financeSetupMessage;
   if(taskFileActions.includes(action))error.portalMessage=taskFileSetup;
   if(action==='task-rating')error.portalMessage=taskRatingSetup;
   if(action==='staff-setup-finish'&&error.storageOperation?.startsWith('portal_staff_'))error.portalMessage=pinSetupMessage;
   if(['agenda','task-save','task-action'].includes(action))error.portalMessage=error.storageOperation==='portal_save_priced_task'
    ?financeSetupMessage:'Habilita la agenda ejecutando database/portal-agenda.sql en Supabase → SQL Editor.';
   if(action.startsWith('quote')||action.startsWith('content'))error.portalMessage=action==='quote-confirm-payment'
    ?'Habilita la confirmación de pagos ejecutando database/portal-payment-confirmation.sql en Supabase → SQL Editor.'
    :'Activa las nuevas funciones ejecutando el archivo completo database/admin-proposals-content.sql en Supabase → SQL Editor.';
  }
  if(['task-save','task-action'].includes(action)){
   const taskWarnings={
    task_compensation_assignee_locked:'El jefe debe quitar el importe de la tarea antes de reasignarla.',
    task_compensation_paid_locked:'El jefe debe cambiar el pago a pendiente antes de reabrir la tarea.'
   };
   if(Object.hasOwn(taskWarnings,error.storageReason))return send(409,{error:taskWarnings[error.storageReason]});
  }
  if(action==='task-action'&&error.storageCode==='23502')error.portalMessage='Ejecuta la versión actual de database/portal-agenda.sql en Supabase para activar las acciones de tareas.';
  if(error.retryAfter)res.setHeader('Retry-After',String(error.retryAfter));
  const status=error.status||503;
  if(activating&&status>=500&&!error.portalMessage){
   const operation=error.storageOperation||'activation';
   const stage=operation==='portal_allow_request'?'LIMITE':operation==='portal_staff_bootstrap'?'GUARDADO':'ACTIVACION';
   const reference=[stage,error.storagePhase,error.storageCode,randomUUID().slice(0,8).toUpperCase()].filter(Boolean).join('-');
   console.error('Falló la activación del portal', {
    reference,operation,phase:error.storagePhase,status:error.storageStatus,
    code:error.storageCode||error.code||error.name
   });
   const needsUpdate=operation==='portal_staff_bootstrap'&&error.storageCode==='21000'&&!error.storagePhase;
   const message=needsUpdate
    ?'Aplica database/portal-staff-activation-fix.sql en Supabase y vuelve a intentar la activación.'
    :'No pudimos confirmar la activación. Si sigue fallando, comparte la referencia.';
   return send(status,{code:'STAFF_ACTIVATION_UNAVAILABLE',reference,error:message+' Referencia '+reference+'.'});
  }
  return send(status,{...(error.portalCode?{code:error.portalCode}:{}),
   error:error.portalMessage||(status!==503?error.message:'No pudimos completar la operación. Revisa la configuración del portal e inténtalo de nuevo.')});
 }
};}
