import {portalRequest,portalArrow} from './portal-ui.js';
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
   if(root){
    root.querySelector('p').textContent='Esta iniciativa es nuestro regalo para quienes emprenden en Panamá. No hay una convocatoria publicada en este momento. Cuando abra, podrás postular gratis desde aquí.';
    root.querySelector('.imp-intro').insertAdjacentHTML('beforeend','<a class="imp-link" href="/servicios">Conocer los servicios de Jey Cee '+portalArrow+'</a>');
   }
   return;
  }
  const banner=document.querySelector('.imp-banner');
  if(banner&&c.phase==='active'&&Date.parse(c.ends)>Date.parse(data.now)){
   const params=new URLSearchParams(location.search);
   const dest=new URL(banner.href);
   for(const k of utmKeys)if(params.has(k))dest.searchParams.set(k,params.get(k).slice(0,100));
   banner.href=dest.href;
   banner.querySelector('span').textContent=dollars(c.budget)+' en servicios para emprendedores.';
   banner.hidden=false;
  }
  if(root){
   const {showCampaign}=await import('./impulsa.js');
   showCampaign(root,data);
  }
 }catch{
  if(!root)return;
  const feedback=root.querySelector('.imp-intro p');
  feedback.setAttribute('role','alert');
  feedback.textContent=preview?'Abre la vista previa desde tu cuenta del jefe.':'No pudimos consultar la convocatoria. Comprueba tu conexión y vuelve a intentarlo.';
  if(!preview){
   const retry=document.createElement('button');
   retry.className='imp-link';
   retry.textContent='Volver a intentar';
   retry.onclick=()=>location.reload();
   feedback.after(retry);
  }
 }
}
