import {portalRequest} from './portal-ui.js';
import {dollars,initialCampaign,utmKeys} from './impulsa-data.js';
import './impulsa-entry.css';

export async function initImpulsa(path){
 const root=document.querySelector('#impulsa');
 const preview=path==='/impulsa'&&new URLSearchParams(location.search).get('preview');
 try{
  let data;
  if(preview){
   const {campaigns}=await portalRequest('/api/admin?action=impulsa',{method:'POST',body:JSON.stringify({op:'list'})});
   const campaign=preview==='new'?initialCampaign:campaigns.find(c=>c.id===preview);
   if(!campaign)throw Error();
   data={campaign,preview:true};
  }else data=await portalRequest('/api/impulsa'+(root?'':'?action=summary'));
  const c=data.campaign;
  if(!c){
   if(root)root.querySelector('p').textContent='No hay una convocatoria publicada en este momento.';
   return;
  }
  if(!preview){
   const params=new URLSearchParams(location.search);
   for(const link of document.querySelectorAll('.imp-nav,.imp-banner')){
    const dest=new URL(link.href);
    for(const k of utmKeys)if(params.has(k))dest.searchParams.set(k,params.get(k).slice(0,100));
    link.href=dest.href;
   }
   document.querySelector('.imp-nav').hidden=false;
   const banner=document.querySelector('.imp-banner');
   if(banner&&c.phase==='active'&&Date.parse(c.ends)>Date.parse(data.now)){
    banner.querySelector('span').textContent=dollars(c.budget)+' en servicios para emprendedores.';
    banner.hidden=false;
   }
  }
  if(root){
   const {showCampaign}=await import('./impulsa.js');
   showCampaign(root,data);
  }
 }catch{
  if(root)root.innerHTML='<h1>Jey Cee Impulsa Panamá</h1><p role="alert">'+(preview?'Abre la vista previa desde tu cuenta del jefe.':'No se pudo consultar la convocatoria. Inténtalo más tarde.')+'</p>';
 }
}
