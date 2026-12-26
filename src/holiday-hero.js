// Medianoche en Panamá (UTC−5). El saludo del 25 y el cambio de año son independientes.
export const christmasDay = Date.parse('2026-12-25T00:00:00-05:00');
export const countdownStart = Date.parse('2026-12-26T00:00:00-05:00');
export const newYear = Date.parse('2027-01-01T00:00:00-05:00');
export const welcomeEnd = Date.parse('2027-01-07T00:00:00-05:00');

export function isNewYearSeason(now){
 return now>=countdownStart && now<welcomeEnd;
}

// Share the initial picture with the server so the browser only fetches one hero.
export function homePortrait(festive){
 const image=festive?'jey-cee-2027':'jey-cee-marble';
 const alt=festive?'Busto de mármol con una corona de laurel y fuegos artificiales dorados':'Busto grecorromano de mármol iluminado en tonos cálidos';
 return `<picture>
   <source media="(max-width: 420px) and (max-resolution: 2dppx)" srcset="/${image}-640.webp">
   <img src="/${image}.webp" srcset="/${image}-640.webp 640w, /${image}.webp 1254w" sizes="(max-width: 600px) 88vw, (max-width: 1600px) 40vw, 740px" width="1254" height="1254" fetchpriority="high" alt="${alt}">
  </picture>${festive?`
  <div class="year-dedication"><span>Bienvenido</span><strong>2027</strong></div>`:''}`;
}
