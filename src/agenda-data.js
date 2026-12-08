export const taskKinds={task:'Tarea',delivery:'Entrega',meeting:'Reunión',follow_up:'Seguimiento'};
export const taskPriorities={low:'Baja',normal:'Normal',high:'Alta'};
export const taskStatuses={pending:'Pendiente',in_progress:'En curso',completed:'Completada',cancelled:'Cancelada'};
export const closedTask=status=>status==='completed'||status==='cancelled';

export function addAgendaDays(day,amount){
 const date=new Date(day+'T00:00:00Z');
 date.setUTCDate(date.getUTCDate()+amount);
 return date.toISOString().slice(0,10);
}

export function agendaRange(mode,anchor,today){
 if(mode==='mine')return {from:today,to:addAgendaDays(today,30)};
 const date=new Date(anchor+'T00:00:00Z');
 if(mode==='week'){
  const from=addAgendaDays(anchor,-(date.getUTCDay()+6)%7);
  return {from,to:addAgendaDays(from,6)};
 }
 const from=anchor.slice(0,7)+'-01';
 date.setUTCMonth(date.getUTCMonth()+1,0);
 return {from,to:date.toISOString().slice(0,10)};
}
