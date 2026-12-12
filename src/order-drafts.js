const storageKey='jeycee-order-numbers-v1';
// Used by mail-only mode and as a compatible candidate until database numbering is enabled.
// The database allocates the final sequential number when its RPC is installed.
export function createOrderNumber(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Panama',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
 const bytes=crypto.getRandomValues(new Uint8Array(12)),suffix=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
 return `JC-${parts.year}${parts.month}${parts.day}-${suffix}`;
}
// Keep only a short reference. A legacy private link must never be stored as a shortcut.
const shortReference=/^JC-\d{4,8}$/;
export function saveOrderNumber(order,storage){
 if(!shortReference.test(order?.number||''))return false;
 try{storage.setItem(storageKey,JSON.stringify([{number:order.number}]));return true;}catch{return false;}
}
export function recentOrderNumber(storage){
 try{
  const rows=JSON.parse(storage.getItem(storageKey)||'[]');
  const number=Array.isArray(rows)?rows[0]?.number:null;
  return typeof number==='string'&&shortReference.test(number)?number:null;
 }catch{return null;}
}
export function forgetOrders(storage){
 try{storage.removeItem(storageKey);return true;}catch{return false;}
}
export function forgetButton(container,onForget){
 const forget=document.createElement('button');
 forget.type='button';
 forget.className='portal-small-button';
 forget.textContent='Olvidar en este navegador';
 forget.onclick=()=>{
  try{
   if(forgetOrders(localStorage)){onForget();return;}
  }catch{}
  forget.textContent='Borra los datos del sitio desde tu navegador';
 };
 container.append(' ',forget);
}
