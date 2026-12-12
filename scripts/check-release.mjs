// Comprueba la configuración que recibe el proceso, sin consultar servicios ni emitir valores.
import {pathToFileURL} from 'node:url';
import {portalConfigurationIssues,databaseOrigin} from '../server/portal-store.js';
import {adminConfigurationIssues} from '../server/admin-auth.js';
import {smtpConfigIssue} from '../server/contact.js';
import {site} from '../src/seo.js';

export function releaseIssues(env,{production=false}={}){
 const issues=[...portalConfigurationIssues(env),...adminConfigurationIssues(env)].map(({variable,code})=>variable+' · '+code);
 const smtp=smtpConfigIssue(env);
 if(smtp)issues.push(smtp);
 if(env.SMTP_HOST&&!/^[a-z0-9.-]+$/i.test(env.SMTP_HOST.trim()))issues.push('SMTP_HOST · formato inválido');
 if(env.SMTP_PASS&&!env.SMTP_PASS.trim())issues.push('SMTP_PASS · vacío');
 const origin=databaseOrigin(env);
 if(origin&&!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin)){
  issues.push('SUPABASE_URL · validar el dominio de Storage con connect-src antes de subir adjuntos');
 }
 let base;
 try{
  const url=new URL(env.PUBLIC_SITE_URL?.trim());
  if(url.protocol==='https:'&&!url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash)base=url.origin;
 }catch{}
 if(!base)issues.push('PUBLIC_SITE_URL · se necesita el origen HTTPS de este entorno para los enlaces de seguimiento');
 else if(production&&base!==site.origin)issues.push('PUBLIC_SITE_URL · comprobar el dominio canónico');
 else if(!production&&['jeycee.shop','www.jeycee.shop'].includes(new URL(base).hostname)){
  issues.push('PUBLIC_SITE_URL · la prueba requiere un dominio aislado de la web pública');
 }
 const keys=['ADMIN_PASSWORD','ADMIN_SESSION_SECRET','SUPABASE_SERVICE_ROLE_KEY','SMTP_PASS','ANTISPAM_SECRET'];
 const declared=keys.map(k=>env[k]?.trim()).filter(Boolean);
 if(new Set(declared).size!==declared.length)issues.push('Separar las claves de los distintos servicios');
 if(keys.some(k=>Object.hasOwn(env,'VITE_'+k)))issues.push('Retirar secretos de variables de cliente VITE_');
 return issues;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const issues=releaseIssues(process.env,{production:process.argv.includes('--production')});
 console.log('Revisión local de variables. No comprueba conexiones, entrega, cobros ni autorización para publicar.');
 for(const issue of issues)console.error('Pendiente · '+issue);
 if(issues.length)process.exitCode=1;
 else console.log('Configuración básica coherente. Quedan pendientes las pruebas con los proveedores.');
}
