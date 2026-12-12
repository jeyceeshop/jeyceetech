import {quoteWhatsApp,officialWhatsApp} from '../src/whatsapp.js';
import {mailboxes} from '../src/email-routing.js';
import {readFile} from 'node:fs/promises';
import {indexablePaths} from '../src/seo.js';
import {publishedContent} from './content.js';
import {renderSite} from './site-render.js';
let templatePromise;
const unavailable=`<!doctype html><html lang="es-PA"><head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Jey Cee · Volvemos enseguida</title>
 <style>
 body{margin:auto;padding:10vh 6vw;max-width:660px;font:18px/1.6 system-ui,sans-serif;color:#f8efe9;background:#181411}
 h1{font-weight:500;font-size:clamp(36px,6vw,64px);line-height:1.07;letter-spacing:-.045em}
 p{color:#decbbf}em{font-family:Georgia,serif;color:#f4bf9f}
 a{display:inline-block;margin:10px 15px 10px 0;color:#f4bf9f;padding-block:12px}
 .action{border-radius:5px;background:#f4bf9f;color:#211713;text-decoration:none;padding:12px 16px}
 </style></head><body><main>
 <b>✦ &nbsp; JEY CEE</b> &nbsp; <em>Luxury in Every Detail</em>
 <h1>Seguimos aquí<br><em>para tu proyecto.</em></h1>
 <p>El catálogo está temporalmente fuera de servicio. Puedes volver en unos minutos o pedir una cotización directamente al equipo.</p>
 <a class="action" href="${quoteWhatsApp()}" rel="noreferrer">WhatsApp ${officialWhatsApp.display} ↗</a>
 <a href="mailto:${mailboxes.business}">${mailboxes.business}</a>
 </main></body></html>`;
export function makeSiteHandler({env=process.env,store,template}={}){return async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');
 const path=String(req.query?.route||'/');if(!['GET','HEAD'].includes(req.method)||!indexablePaths.includes(path)){res.setHeader('X-Robots-Tag','noindex');return res.status(404).send('Página no encontrada.');}
 try{const snapshot=await publishedContent({env,store}),source=template||await(templatePromise??=readFile(new URL('./generated/site-template.html',import.meta.url),'utf8'));const html=renderSite(source,path,snapshot);return res.status(200).send(req.method==='HEAD'?'':html);}
 catch{
  res.setHeader('Retry-After','30');
  return res.status(503).send(req.method==='HEAD'?'':unavailable);
 }
};}
