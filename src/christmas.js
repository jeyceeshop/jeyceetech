import './christmas.css';

const startsAt = Date.parse('2026-12-08T00:00:00-05:00');
const endsAt = Date.parse('2026-12-26T00:00:00-05:00');

function decorateHome(hero) {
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

 const card=document.createElement('section');
 card.className='christmas-section';
 card.setAttribute('aria-labelledby','christmas-title');
 card.innerHTML=`
  <div class="christmas-card">
   <img class="christmas-art" src="/christmas-jey-cee.webp"
    srcset="/christmas-jey-cee-640.webp 640w, /christmas-jey-cee.webp 1200w"
    sizes="(max-width: 650px) 90vw, 48vw" width="1200" height="800"
    alt="Figuras artesanales de Santa Claus y un duende en una escena navideña"
    loading="lazy" decoding="async">
   <div class="christmas-copy">
    <h2 id="christmas-title">Feliz <em>Navidad.</em></h2>
    <p>De parte del equipo de Jey Cee, que disfrutes estas fiestas en buena compañía.</p>
   </div>
  </div>`;
 hero.after(card);

 return [snow,card];
}

export function initChristmas() {
 const now=Date.now();
 if(now<startsAt||now>=endsAt)return;

 const brand=document.querySelector('body > header .brand');
 const hero=document.querySelector('.home-hero');
 brand?.classList.add('brand--christmas');
 const decorations=hero?decorateHome(hero):[];

 const expire=()=>{
  if(Date.now()<endsAt)return;
  brand?.classList.remove('brand--christmas');
  decorations.forEach(element=>element.remove());
  document.removeEventListener('visibilitychange',expire);
  window.removeEventListener('pageshow',expire);
 };
 setTimeout(expire,endsAt-now);
 document.addEventListener('visibilitychange',expire);
 window.addEventListener('pageshow',expire);
}
