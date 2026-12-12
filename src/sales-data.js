export const stages={
 new:['Prospecto','Revisar la solicitud'],
 draft:['Borrador','Terminar la propuesta'],
 sent:['Enviada','Consultar con el cliente'],
 changes:['Revisar','Preparar una nueva versión'],
 accepted:['Aceptada','Verificar el pago'],
 paid:['Pago confirmado','Coordinar la entrega'],
 closed:['Cancelada','Revisar el historial']
};
export const salesAccess=profile=>Boolean(profile&&(profile.owner||
 ['requests','proposals'].every(key=>profile.permissions.includes(key))));
