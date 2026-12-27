import './art-viewer.css';

function icon(path){
 return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
const expand=icon('M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5');
const close=icon('M5 5l14 14M5 19 19 5');
const plus=icon('M4 12h16M12 4v16');
const minus=icon('M4 12h16');

export function initArtViewer(){
 const cover=document.querySelector('.project-cover'),source=cover?.querySelector('img');
 if(!source||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
 const button=document.createElement('button');
 button.className='jc-expand';
 button.type='button';
 button.innerHTML=`<span>${expand} Ampliar imagen</span>`;
 const frame=document.createElement('div');
 frame.className='jc-cover';
 source.replaceWith(frame);
 frame.append(source,button);
 button.addEventListener('click',()=>showArt(cover,source));
}

function showArt(cover,source){
 const dialog=document.createElement('dialog');
 dialog.className='jc-viewer';
 dialog.setAttribute('aria-labelledby','jc-work-title');
 dialog.innerHTML=`<div class="jc-viewer-bar">
  <img src="/mark.svg" alt="" width="26" height="29">
  <h2 id="jc-work-title"></h2>
  <button type="button" class="jc-zoom"></button>
  <button type="button" class="jc-close" aria-label="Cerrar imagen" autofocus>${close}</button>
 </div>
 <div class="jc-inspection" tabindex="0" role="region" aria-label="Imagen del proyecto" aria-describedby="jc-instruction"></div>
 <div class="jc-viewer-caption"><span></span><span id="jc-instruction"></span></div>`;
 const title=document.querySelector('.project-heading h1').firstChild.textContent;
 dialog.querySelector('h2').textContent=title;
 dialog.querySelector('.jc-viewer-caption span').textContent=cover.querySelector('figcaption').lastElementChild?.textContent||cover.querySelector('figcaption').textContent;
 const stage=dialog.querySelector('.jc-inspection');
 const zoom=dialog.querySelector('.jc-zoom');
 const art=source.cloneNode();
 const ratio=Number(source.getAttribute('width'))/Number(source.getAttribute('height'))||1.5;
 art.draggable=false;
 art.removeAttribute('style');
 art.sizes='100vw';
 stage.append(art);
 let magnified=false,drag=null,moved=false;
 // Scroll a real image rather than emulating inertia or intercepting touch gestures.
 function fit(fx=.5,fy=.5){
  const w=stage.clientWidth,h=stage.clientHeight;
  const fitWidth=Math.min(w,h*ratio);
  art.style.width=Math.round(fitWidth*(magnified?2.5:1))+'px';
  art.sizes=magnified?'1536px':'100vw';
  stage.scrollLeft=fx*stage.scrollWidth-w/2;
  stage.scrollTop=fy*stage.scrollHeight-h/2;
 }
 function paint(fx,fy){
  stage.classList.toggle('is-zoomed',magnified);
  zoom.innerHTML=magnified?minus+' Ajustar':plus+' Acercar';
  dialog.querySelector('#jc-instruction').textContent=magnified?'Arrastra o usa las flechas para explorar.':'Selecciona un punto para acercarte.';
  fit(fx,fy);
 }
 function toggle(event){
  const box=art.getBoundingClientRect();
  magnified=!magnified;
  if(event&&magnified)paint((event.clientX-box.left)/box.width,(event.clientY-box.top)/box.height);
  else paint();
 }
 zoom.onclick=()=>toggle();
 dialog.querySelector('.jc-close').onclick=()=>dialog.close();
 stage.onclick=event=>{
  if(moved){moved=false;return;}
  if(event.target===art||magnified)toggle(event);
  else dialog.close();
 };
 stage.onpointerdown=event=>{
  moved=false;
  if(!magnified||event.pointerType!=='mouse'||event.button!==0)return;
  stage.setPointerCapture(event.pointerId);
  drag={x:event.clientX,y:event.clientY,left:stage.scrollLeft,top:stage.scrollTop};
 };
 stage.onpointermove=event=>{
  if(!drag)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(Math.abs(dx)+Math.abs(dy)>4)moved=true;
  stage.scrollLeft=drag.left-dx;
  stage.scrollTop=drag.top-dy;
 };
 stage.onlostpointercapture=()=>{drag=null;};
 dialog.onkeydown=event=>{
  if(event.ctrlKey||event.altKey||event.metaKey)return;
  const delta={ArrowLeft:[-80,0],ArrowRight:[80,0],ArrowUp:[0,-80],ArrowDown:[0,80]}[event.key];
  if(magnified&&Array.isArray(delta)){
   event.preventDefault();
   stage.scrollBy(...delta);
  }else if(event.target===stage&&['Enter',' '].includes(event.key)){
   event.preventDefault();
   toggle();
  }
 };
 const resize=()=>fit();
 const dismiss=()=>dialog.close();
 dialog.onclose=()=>{
  window.removeEventListener('resize',resize);
  window.removeEventListener('pagehide',dismiss);
  dialog.remove();
 };
 document.body.append(dialog);
 dialog.showModal();
 paint();
 window.addEventListener('resize',resize);
 window.addEventListener('pagehide',dismiss);
}
