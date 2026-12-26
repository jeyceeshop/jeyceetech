import nodemailer from 'nodemailer';
import {smtpConfig} from './contact.js';
import {portalConfigured,makePortalStore,requestIp} from './portal-store.js';
import {privateHeaders,sameOrigin,readJson} from './admin-auth.js';
import {issueChallenge,verifyChallenge} from './antispam.js';
import {publishedContent} from './content.js';
import {validateFields,utmKeys,dollars,states,criteria,phases,budgetLimit} from '../src/impulsa-data.js';
import {serviceIds} from '../src/content-defaults.js';

function check(ok,message='Revisa los datos de la solicitud.',status=400){
 if(!ok)throw Object.assign(Error(message),{status});
}
const integer=(value,max)=>Number.isSafeInteger(value)&&value>0&&value<=max;
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
function text(value,max,min=0){
 check(typeof value==='string'&&value.trim().length>=min&&value.length<=max&&!value.includes('\0'));
 return value.trim();
}
async function checkedImages(files){
 check(Array.isArray(files)&&files.length<=3,'Puedes adjuntar hasta tres imágenes.');
 if(!files.length)return [];
 const {default:sharp}=await import('sharp');
 const result=[];
 for(const image of files){
  check(typeof image==='string'&&image.length<=1200000&&/^[a-zA-Z0-9+/]+=*$/.test(image),'Revisa el tamaño de las imágenes.');
  try{
   const bytes=Buffer.from(image,'base64');
   if(!(bytes.toString('hex',0,3)==='ffd8ff'||bytes.toString('hex',0,8)==='89504e470d0a1a0a'||
    (bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')))throw Error();
   const src=sharp(bytes,{limitInputPixels:16000000,failOn:'error'});
   if(!['png','jpeg','webp'].includes((await src.metadata()).format))throw Error();
   const safe=await src.rotate().resize(1440,1440,{fit:'inside',withoutEnlargement:true}).flatten({background:'#fff'}).jpeg({quality:82}).toBuffer();
   if(safe.length>850000)throw Error();
   result.push(safe.toString('base64'));
  }catch{check(false,'Usa fotos JPG, PNG o WebP de menor tamaño.');}
 }
 return result;
}
async function sendReceipt(db,record,fields,env,transportFactory=nodemailer.createTransport){
 let transport,mail='failed';
 try{
  const config=smtpConfig(env);
  if(!config)throw Error();
  transport=transportFactory(config);
  const close=new Date(record.ends).toLocaleString('es-PA',{timeZone:'America/Panama',dateStyle:'long',timeStyle:'short'});
  const result=await transport.sendMail({from:{name:'Jey Cee Impulsa Panamá',address:config.auth.user},to:fields.email,
   subject:'Postulación recibida · '+record.code+' · Jey Cee Impulsa Panamá',
   text:`Hola, ${fields.name}.\n\n¡Tu emprendimiento ha sido postulado exitosamente!\n\n${record.title}\nEmprendimiento: ${fields.business}\nCódigo de participación: ${record.code}\nCierre previsto: ${close} (Panamá).\n\nEvaluaremos la necesidad, viabilidad e impacto de cada propuesta. El fondo de hasta ${dollars(record.budget)} en servicios se distribuye entre varios negocios. No se entrega efectivo. Participar es gratis y no garantiza la selección. Te contactaremos si tu negocio resulta seleccionado.\n\nConsulta la convocatoria y sus bases en https://www.jeycee.shop/impulsa\nEquipo de Jey Cee`,
   disableFileAccess:true,disableUrlAccess:true});
  if(result.accepted?.some(a=>String(a).toLowerCase()===fields.email))mail='sent';
 }catch{/* La inscripción ya está confirmada. El jefe puede reintentar. */}
 finally{transport?.close?.();}
 await db.impulsa('mail',{code:record.code,mail}).catch(()=>{});
 return {code:record.code,mail};
}
function checked(result){
 check(!result.forbidden,'Acceso denegado.',403);
 check(!result.error,result.error,409);
 return result;
}
export function makeImpulsaHandler({env=process.env,store,transportFactory}={}){
 return async(req,res)=>{
  privateHeaders(res);
  const send=(code,result)=>res.status(code).json(result);
  try{
   const action=req.query?.action||'public';
   const readCampaign=req.method==='GET'&&['public','summary'].includes(action);
   if(!portalConfigured(env)&&readCampaign)return send(200,{});
   check(portalConfigured(env),'Convocatoria no disponible.',503);
   const db=store||makePortalStore(env),ip=requestIp(req);
   const secret='impulsa:'+String(env.ANTISPAM_SECRET||env.SUPABASE_SERVICE_ROLE_KEY);
   if(readCampaign){
    try{return send(200,await db.impulsa(action));}
    catch(err){if(err.portalCode==='PORTAL_DATABASE_SETUP_REQUIRED')return send(200,{});throw err;}
   }
   if(req.method==='GET'&&action==='challenge'){
    await db.limit('impulsa-challenge',ip,40,600);
    return send(200,issueChallenge(secret));
   }
   check(req.method==='POST'&&['apply','visit'].includes(action),'Método no permitido.',405);
   check(sameOrigin(req),'Origen no permitido.',403);
   const data=readJson(req,action==='apply'?3850000:1024);
   const {campaign,version}=data;
   check(uuid(campaign)&&integer(version,2147483647));
   if(action==='visit'){
    await db.limit('impulsa-visit',ip,80,600);
    return send(200,checked(await db.impulsa('visit',{campaign,version})));
   }
   await db.limit('impulsa-apply',ip,12,900);
   const proof=verifyChallenge(data.antispam,secret);
   check(!data.website&&proof,'Revisa la verificación antispam.');
   const consent={terms:true,privacy:true,email:data.consent?.email===true,whatsapp:data.consent?.whatsapp===true};
   check(data.consent?.terms===true&&data.consent?.privacy===true,'Acepta las bases y el aviso de privacidad.');
   const fields=validateFields(data.fields,serviceIds);
   const utm=Object.fromEntries(utmKeys.map(key=>[key,text(data.utm?.[key]??'',100)]));
   const files=await checkedImages(data.files??[]);
   const saved=checked(await db.impulsa('apply',{campaign,version,fields,utm,consent,nonce:proof.nonce,files}));
   return send(201,await sendReceipt(db,saved,fields,env,transportFactory));
  }catch(error){
   const status=error.status||503;
   return send(status,{error:status>=500?'No pudimos verificar la convocatoria. Inténtalo más tarde.':error.message});
  }
 };
}

export async function administerImpulsa(db,hash,data,env,transportFactory){
 const {op,campaign,code,version}=data;
 const run=async payload=>checked(await db.impulsa(op,payload,hash));
 const catalog=async()=>Object.fromEntries(Object.entries((await publishedContent({store:db,env})).content.services).map(([id,s])=>[id,s.name]));
 if(op==='list')return {...await run({}),catalog:await catalog()};
 if(op==='save'){
  const {title,budget,phase,starts,ends,reviewed,terms,privacy}=data;
  check(campaign==null?phase==='draft':uuid(campaign)&&integer(version,2147483647));
  check(integer(budget,budgetLimit),'El máximo es $2,000.');
  check(typeof phase==='string'&&Object.hasOwn(phases,phase));
  for(const date of [starts,ends])check(date===null||typeof date==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:00-05:00$/.test(date)&&Number.isFinite(Date.parse(date)),'Revisa las fechas de Panamá.');
  check(!(starts&&ends)||Date.parse(starts)<Date.parse(ends),'El cierre debe ser posterior al inicio.');
  check(phase==='draft'||starts&&ends&&reviewed===true,'Define las fechas y revisa las bases y la privacidad.');
  if(phase==='active'){
   check(Date.parse(ends)>Date.now(),'La fecha de cierre ya pasó.');
   check(data.confirm===true&&smtpConfig(env),'Confirma la publicación y revisa la configuración SMTP.');
  }
  return run({campaign,version,title:text(title,100,4),budget,phase,starts,ends,reviewed:reviewed===true,terms:text(terms,6000,50),privacy:text(privacy,6000,50)});
 }
 check(uuid(campaign));
 if(op==='page'){
  check(data.before==null||integer(data.before,Number.MAX_SAFE_INTEGER));
  return run({campaign,before:data.before});
 }
 check(typeof code==='string'&&/^JC-IMP-\d{4,18}$/.test(code));
 if(op==='file'){
  check(integer(data.position,3));
  return run({campaign,code,position:data.position});
 }
 check(integer(version,2147483647));
 if(op==='withdraw'){
  check(['email','whatsapp'].includes(data.channel));
  return run({campaign,code,version,channel:data.channel});
 }
 if(op==='resend'){
  await db.limit('impulsa-resend',code,3,3600);
  const row=await run({campaign,code,version});
  return sendReceipt(db,row,row.fields,env,transportFactory);
 }
 check(op==='review'&&typeof data.status==='string'&&Object.hasOwn(states,data.status));
 const selected=['selected','delivered'].includes(data.status);
 const scores={};
 for(const key of Object.keys(criteria)){
  const score=data.scores?.[key];
  if(score==null&&!selected)continue;
  check(integer(score,5),'Califica necesidad, viabilidad e impacto del 1 al 5.');
  scores[key]=score;
 }
 check(Array.isArray(data.awards)&&data.awards.length<=serviceIds.length&&selected===(data.awards.length>0),'Revisa los servicios asignados y el estado.');
 const names=selected?await catalog():{};
 const awards=data.awards.map(a=>{
  check(serviceIds.includes(a?.service)&&integer(a.cents,budgetLimit),'Selecciona un servicio y un importe válido.');
  return {service:a.service,name:names[a.service],cents:a.cents};
 });
 check(new Set(awards.map(a=>a.service)).size===awards.length,'No repitas servicios.');
 const visible=data.visible===true;
 const permission_note=text(data.permission_note??'',600,visible?5:0);
 check(!visible||selected&&data.confirm===true,'Confirma la autorización antes de publicar.');
 return run({campaign,code,version,status:data.status,notes:text(data.notes,3000),scores,awards,permission_note,visible});
}
