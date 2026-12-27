// Small, single-stroke symbols shared by the access screen and the private workspace.
const symbols={
 menu:'M3 6h18M3 12h18M3 18h18',
 requests:'M3 5h18v14H3z M3 13h5l1.5 3h5l1.5-3h5',
 sales:'M3 19h18M5 15l5-5 4 3 6-8m-5 0h5v5',
 agenda:'M3 6h18v15H3zM7 3v6m10-6v6M3 11h18M8 15h.5m3.5 0h.5',
 finance:'M3 7h18v13H3zM3 7l14-4v4M21 12h-6v4h6',
 impulsa:'M3 21 12 3l9 18-9-5zM12 3v13',
 content:'M13 5H4v15h15v-9M10 14l1-4 8-8 3 3-8 8z',
 staff:'M14 21v-2a6 6 0 0 0-12 0v2M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 5 5v2',
 logout:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
 order:'M4 7h16l1 14H3zM8 10V6a4 4 0 0 1 8 0v4',
 ticket:'M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM15 5v2m0 4v2m0 4v2',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
 active:'M2 12h5l3-8 4 16 3-8h5',
 refresh:'M20 10a8 8 0 1 0-1.3 6M20 4v6h-6',
 search:'M16.5 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15 15l6 6',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 eye:'M2 12q10-15 20 0-10 15-20 0zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 hide:'M3 3l18 18M9 5q8-2 13 7l-3 4M5 8l-3 4q6 10 15 6M9 10a3 3 0 0 0 4 5',
 next:'M4 12h16m-6-6 6 6-6 6',
 back:'M20 12H4m6 6-6-6 6-6',
 open:'M9 5l7 7-7 7',
 close:'M6 6l12 12M6 18 18 6',
 sign:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4M12 21h9'
};
export function symbol(name){
 return `<svg class="desk-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${symbols[name]}"/></svg>`;
}

// Echo the contour lines of the homepage at a smaller scale.
export function engraving(){
 const strokes=Array.from({length:17},(_,i)=>`<path d="M-8 ${146+3*i}C118 ${318-i*8} 251 ${69+i*11} 398 ${219+i*2}S665 ${288-i*12} 822 ${38+i*7}"/>`);
 return `<svg class="desk-engraving" viewBox="0 0 810 310" fill="none" stroke="currentColor" stroke-width=".7" preserveAspectRatio="none" aria-hidden="true">${strokes.join('')}</svg>`;
}
