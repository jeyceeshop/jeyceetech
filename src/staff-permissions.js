export const staffPermissions = {
 requests: 'Solicitudes y conversación',
 agenda: 'Agenda y tareas',
 proposals: 'Propuestas comerciales',
 payments: 'Confirmar pagos',
 content: 'Publicar contenido'
};

export function canAccess(profile, permission) {
 return !profile || profile.owner || profile.permissions.includes(permission);
}
