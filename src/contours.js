export function contours(){
 const paths=Array.from({length:24},(_,i)=>
  '<path d="M-20 '+(420+i*5)+' C410 '+(910-i*16)+' 490 '+(350+15*i)+' 890 '+(540+6*i)+' S1250 '+(560-15*i)+' 1490 '+(126+14*i)+'"/>').join('');
 return '<svg class="contour" viewBox="0 0 1440 840" fill="none" stroke="currentColor" stroke-width=".7" preserveAspectRatio="none" aria-hidden="true">'+paths+'</svg>';
}
