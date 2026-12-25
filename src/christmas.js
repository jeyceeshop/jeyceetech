import './christmas.css';

const startsAt = Date.parse('2026-12-08T00:00:00-05:00');
const christmasDay = Date.parse('2026-12-25T00:00:00-05:00');
const endsAt = Date.parse('2026-12-26T00:00:00-05:00');

function mountSnow() {
 const snow=document.createElement('div');
 snow.className='christmas-snow';
 snow.setAttribute('aria-hidden','true');
 for(let i=0;i<24;i++){
  const flake=document.createElement('span');
  flake.style.setProperty('--flake-x',((i*31+7)%99)+'%');
  flake.style.setProperty('--flake-size',(2+i%3)+'px');
  const flakeTime=8+(i%7)*0.8;
  flake.style.setProperty('--flake-delay',(-flakeTime*((i*17)%24)/24)+'s');
  flake.style.setProperty('--flake-time',flakeTime+'s');
  flake.style.setProperty('--flake-drift',((i%5)-2)*16+'px');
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

export function initChristmas() {
 const now=Date.now();
 if(now<startsAt||now>=endsAt)return;

 const brand=document.querySelector('body > header .brand');
 const hero=document.querySelector('.home-hero');
 brand?.classList.add('brand--christmas');
 const snow=hero?mountSnow():null;
 if(now>=christmasDay)showGreeting();

 const expire=()=>{
  if(Date.now()<endsAt)return;
  brand?.classList.remove('brand--christmas');
  snow?.remove();
  document.querySelector('.christmas-dialog[open]')?.close();
  document.removeEventListener('visibilitychange',expire);
  window.removeEventListener('pageshow',expire);
 };
 setTimeout(expire,endsAt-now);
 document.addEventListener('visibilitychange',expire);
 window.addEventListener('pageshow',expire);
}
