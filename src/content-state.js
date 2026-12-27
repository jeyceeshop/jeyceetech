// Only published, public site information is stored here. Never credentials or customer data.
export let managedContent=null;
export let managedVersion=0;
export function setManagedState(document,version){managedContent=document;managedVersion=version;}

export const defaultHome=Object.freeze({title:'Agencia digital',location:'en Panamá.',emphasis:'Ideas que crecen.',description:'Diseñamos marcas, desarrollamos sitios web y trazamos estrategias de marketing digital para empresas en Panamá.'});
