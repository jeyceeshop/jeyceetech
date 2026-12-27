// Keep normal links, form submissions and history intact. Only pair the
// selected artwork during a native same-origin document transition.
function matchArtwork(transition,other){
 if(!transition||!other)return;
 const url=new URL(other);
 if(url.origin!==location.origin)return;
 const card=[...document.querySelectorAll('.portfolio-card:not([hidden])')].find(a=>a.pathname===url.pathname);
 const art=card?.querySelector('.portfolio-card-visual img');
 if(!art)return;
 art.style.viewTransitionName='jc-art';
 const reset=()=>art.style.removeProperty('view-transition-name');
 transition.finished.then(reset,reset);
}

function revealHeadings(signal){
 if(!('IntersectionObserver' in window)||!Element.prototype.animate)return;
 const headings=document.querySelectorAll('.section-heading h2,.project-section-label h2,.portfolio-cta h2,.price-comparison h2');
 if(!headings.length)return;
 const running=new Set();
 const observer=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting,boundingClientRect} of entries){
   if(!isIntersecting)continue;
   observer.unobserve(target);
   // A deep link or restored page should never animate already visible copy.
   if(signal.aborted||boundingClientRect.top<innerHeight*.55)continue;
   const animation=target.animate([
    {opacity:.48,transform:'translateY(16px)'},
    {opacity:1,transform:'none'}
   ],{duration:590,easing:'cubic-bezier(.22,.7,.13,1)'});
   running.add(animation);
   animation.onfinish=()=>running.delete(animation);
  }
 },{rootMargin:'0px 0px -5% 0px'});
 headings.forEach(el=>observer.observe(el));
 signal.addEventListener('abort',()=>{
  observer.disconnect();
  for(const animation of running)animation.cancel();
 },{once:true});
}

function followPointer(signal){
 // Touch retains the usual one-tap navigation. Only track the active image.
 if(!matchMedia('(any-hover:hover) and (any-pointer:fine)').matches)return;
 document.querySelectorAll('.portfolio-card-visual').forEach(frame=>{
  const image=frame.querySelector('img');
  let pending=0,x,y;
  function update(){
   pending=0;
   const box=frame.getBoundingClientRect();
   if(!box.width||!box.height)return;
   const dx=(.5-(x-box.left)/box.width)*4;
   const dy=(.5-(y-box.top)/box.height)*4;
   image.style.setProperty('--pan-x',dx.toFixed(2)+'%');
   image.style.setProperty('--pan-y',dy.toFixed(2)+'%');
  }
  function reset(){
   cancelAnimationFrame(pending);
   pending=0;
   image.style.removeProperty('--pan-x');
   image.style.removeProperty('--pan-y');
  }
  frame.addEventListener('pointermove',event=>{
   if(event.pointerType!=='mouse')return;
   x=event.clientX;
   y=event.clientY;
   if(!pending)pending=requestAnimationFrame(update);
  },{signal});
  frame.addEventListener('pointerleave',reset,{signal});
  signal.addEventListener('abort',reset,{once:true});
 });
}

// Browsers without scroll timelines only need a listener while the bust is in view.
function marbleFallback(image,signal){
 if(!image||CSS.supports('animation-timeline:view(block 0px)')&&CSS.supports('animation-range:exit-crossing 0% exit-crossing 100%'))return;
 if(!('IntersectionObserver' in window))return;
 const frame=image.parentElement;
 let pending=0;
 function update(){
  pending=0;
  const rect=frame.getBoundingClientRect();
  const progress=Math.max(0,Math.min(1,-rect.top/rect.height));
  image.style.transform='translate3d(0,'+progress*7+'%,0) scale('+(1+progress*.045)+')';
 }
 function schedule(){if(!pending)pending=requestAnimationFrame(update);}
 function stop(){
  removeEventListener('scroll',schedule);
  removeEventListener('resize',schedule);
  cancelAnimationFrame(pending);
  pending=0;
 }
 const observer=new IntersectionObserver(([entry])=>{
  if(signal.aborted)return;
  if(!entry.isIntersecting){stop();return;}
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  schedule();
 });
 observer.observe(frame);
 signal.addEventListener('abort',()=>{
  observer.disconnect();
  stop();
  image.style.removeProperty('transform');
 },{once:true});
}

export function initMotion(){
 const motion=matchMedia('(prefers-reduced-motion:no-preference)');
 const hero=document.querySelector('.home-hero');
 let active;
 function sync(){
  const enabled=motion.matches&&!hero?.classList.contains('holiday-paused');
  document.documentElement.classList.toggle('jc-motion',enabled);
  if(!enabled){
   document.documentElement.classList.remove('jc-intro');
   active?.abort();
   active=null;
   return;
  }
  if(active)return;
  active=new AbortController();
  const {signal}=active;
  revealHeadings(signal);
  followPointer(signal);
  marbleFallback(hero?.querySelector('.home-visual img'),signal);
 }
 motion.addEventListener('change',sync);
 hero?.querySelector('.snow-toggle')?.addEventListener('click',sync);
 sync();
 if(active)document.documentElement.classList.add('jc-intro');
 window.addEventListener('pageswap',event=>{
  if(!active){event.viewTransition?.skipTransition();return;}
  matchArtwork(event.viewTransition,event.activation?.entry?.url);
 });
 window.addEventListener('pagereveal',event=>{
  if(!active){event.viewTransition?.skipTransition();return;}
  matchArtwork(event.viewTransition,window.navigation?.activation?.from?.url);
 });
}
