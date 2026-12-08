import './mothers-day.css';

const startsAt = Date.parse('2026-12-08T00:00:00-05:00');
const endsAt = Date.parse('2026-12-09T00:00:00-05:00');
const seenKey = 'jeycee-mothers-day-2026';

export function initMothersDayGreeting() {
 const now = Date.now();
 if (now < startsAt || now >= endsAt) return;

 try {
  if (sessionStorage.getItem(seenKey)) return;
 } catch {}

 const dialog = document.createElement('dialog');
 dialog.className = 'mothers-day-dialog';
 dialog.setAttribute('aria-labelledby','mothers-day-title');
 dialog.setAttribute('aria-describedby','mothers-day-message');
 dialog.innerHTML = `
  <div class="mothers-day-card">
   <button class="mothers-day-close" type="button" aria-label="Cerrar saludo del Día de las Madres" autofocus>×</button>
   <div class="mothers-day-copy">
    <p class="mothers-day-date">8 de diciembre · Panamá</p>
    <h2 id="mothers-day-title">Feliz Día de las <em>Madres panameñas.</em></h2>
    <p id="mothers-day-message">Gracias por el amor con el que cuidan, enseñan y acompañan cada día.</p>
    <div class="mothers-day-signature">
     <img src="/mark.svg" width="27" height="30" alt="">
     <span>Con cariño,<br><strong>Jey Cee</strong></span>
    </div>
   </div>
   <img class="mothers-day-art" src="/mothers-day-2026.webp" width="720" height="900" alt="" decoding="async">
  </div>`;
 document.body.append(dialog);

 dialog.querySelector('button').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{
  if (event.target===dialog) dialog.close();
 });

 const closeIfExpired=()=>{
  if (Date.now()>=endsAt) dialog.close();
 };
 const timer=setTimeout(closeIfExpired,endsAt-now);
 document.addEventListener('visibilitychange',closeIfExpired);
 window.addEventListener('pageshow',closeIfExpired);
 dialog.addEventListener('close',()=>{
  clearTimeout(timer);
  document.removeEventListener('visibilitychange',closeIfExpired);
  window.removeEventListener('pageshow',closeIfExpired);
  dialog.remove();
 },{once:true});

 dialog.showModal();
 try {
  sessionStorage.setItem(seenKey,'1');
 } catch {}
}
