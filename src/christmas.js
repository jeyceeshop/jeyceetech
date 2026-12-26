import './christmas.css';
import {christmasDay,countdownStart,newYear,welcomeEnd,isNewYearSeason,homePortrait} from './holiday-hero.js';

const startsAt = Date.parse('2026-12-08T00:00:00-05:00');

function mountSnow() {
 const snow=document.createElement('div');
 snow.className='christmas-snow';
 snow.setAttribute('aria-hidden','true');
 const count=44;
 for(let i=0;i<count;i++){
  const flake=document.createElement('span');
  flake.style.setProperty('--flake-x',((i*37+7)%99)+'%');
  flake.style.setProperty('--flake-size',(2+i%4)+'px');
  const flakeTime=10+(i%7)*1.2;
  flake.style.setProperty('--flake-delay',(-flakeTime*((i*13)%count)/count)+'s');
  flake.style.setProperty('--flake-time',flakeTime+'s');
  flake.style.setProperty('--flake-drift',((i%5)-2)*16+'px');
  flake.style.setProperty('--flake-y',((i*13)%count)/count*100+'%');
  snow.append(flake);
 }
 document.body.append(snow);

 return snow;
}

function showGreeting() {
 const key='jeycee-christmas-2026';
 try {
  if(sessionStorage.getItem(key))return;
 } catch {}

 const dialog=document.createElement('dialog');
 dialog.className='christmas-dialog';
 dialog.setAttribute('aria-labelledby','christmas-title');
 dialog.setAttribute('aria-describedby','christmas-message');
 dialog.innerHTML=`
  <div class="christmas-card">
   <div class="christmas-art" aria-hidden="true"></div>
   <p class="christmas-signature">Jey Cee</p>
   <h2 id="christmas-title">¡Feliz <em>Navidad!</em></h2>
   <p id="christmas-message">Que hoy sobren los abrazos y el tiempo para compartir. Gracias por dejar que tus ideas crezcan con nosotros.</p>
   <button type="button" class="button light">Entrar al sitio <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg></button>
   <button type="button" class="christmas-close" aria-label="Cerrar saludo navideño">×</button>
  </div>`;
 document.body.append(dialog);
 dialog.addEventListener('click',event=>{
  if(event.target===dialog||event.target.closest('button'))dialog.close();
 });
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
 try { sessionStorage.setItem(key,'1'); } catch {}
}

function mountHomeDecorations(hero){
 const snow=mountSnow();
 const top=hero.querySelector('.home-hero-top');
 const visual=hero.querySelector('.home-visual');
 const greeting=document.createElement('div');
 greeting.className='year-greeting';
 const button=document.createElement('button');
 button.type='button';
 button.className='snow-toggle';
 button.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h3v12H4zM9 2h3v12H9z"/><path d="M4 1l10 7-10 7z"/></svg>';
 const label=()=>{button.title=button.ariaLabel=snow.classList.contains('paused')?'Reanudar animaciones':'Pausar animaciones';};
 label();
 button.addEventListener('click',()=>{
  snow.classList.toggle('paused');
  hero.classList.toggle('holiday-paused');
  label();
 });
 top.append(button);

 let clock;
 return now=>{
  const festive=isNewYearSeason(now);
  if(festive!==!!visual.querySelector('.year-dedication'))visual.innerHTML=homePortrait(festive);
  if(!festive){
   greeting.remove();
   return;
  }
  if(!greeting.isConnected)button.before(greeting);
  if(now>=newYear){
   if(clock||!greeting.textContent)greeting.textContent='¡Feliz Año Nuevo!';
   clock=null;
   return;
  }
  if(!clock){
   greeting.innerHTML='<span>Rumbo al 2027</span><span class="year-clock" role="timer" aria-live="off"></span>';
   clock=greeting.lastElementChild;
  }
  const seconds=Math.ceil((newYear-now)/1000);
  const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
  clock.textContent=values.map((n,i)=>String(n).padStart(2,'0')+['d','h','m','s'][i]).join(' ');
 };
}

export function initChristmas() {
 const now=Date.now();
 if(now<startsAt)return;

 // The hat and snow stay enabled independently of the one-day greeting.
 document.querySelector('body > header .brand')?.classList.add('brand--christmas');
 const hero=document.querySelector('.home-hero');
 const updateHome=hero?mountHomeDecorations(hero):null;
 let timer, greeted=false;
 function refresh(){
  clearTimeout(timer);
  if(document.hidden)return;
  const time=Date.now();
  if(time>=christmasDay&&time<countdownStart){
   if(!greeted)showGreeting();
   greeted=true;
  }else if(greeted){
   document.querySelector('.christmas-dialog[open]')?.close();
   greeted=false;
  }
  updateHome?.(time);
  const next=[christmasDay,countdownStart,newYear,welcomeEnd].find(date=>date>time);
  if(!next || (!hero && time>=countdownStart)){
   document.removeEventListener('visibilitychange',refresh);
   window.removeEventListener('pageshow',refresh);
   return;
  }
  const ticking=hero&&next===newYear;
  timer=setTimeout(refresh,ticking?1000-time%1000:next-time);
 }
 document.addEventListener('visibilitychange',refresh);
 window.addEventListener('pageshow',refresh);
 refresh();
}
