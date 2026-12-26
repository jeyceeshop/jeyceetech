import {readFile} from 'node:fs/promises';
import {fixture,env} from './managed-fixture.js';
import {staffStore} from '../server/managed-store.js';
import {makeAdminHandler} from '../server/admin.js';

export const migrations=[
 'portal-number-only','portal-sequential-numbers','support-promotions','support-tickets',
 'portal-payment-confirmation','portal-request-archive','portal-staff-accounts',
 'portal-staff-activation-fix','portal-agenda','portal-finances','portal-task-ratings',
 'portal-task-attachments','reviews','portal-sales','portal-access','impulsa'
];
export const install=(pg,name)=>readFile(new URL('../database/'+name+'.sql',import.meta.url),'utf8').then(sql=>pg.exec(sql));

export async function workspaceFixture(){
 const setup=await fixture();
 const {pg,db,rpc,request}=setup;
 try{
  // Storage en Supabase vive fuera del esquema public. Simulamos solo su contrato SQL.
  await pg.exec(`create schema storage;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
   create table storage.objects(bucket_id text,name text,metadata jsonb,created_at timestamptz default now());
   alter table storage.objects enable row level security;`);
  for(const name of migrations)await install(pg,name);
  Object.assign(db,staffStore({request,rpc}));
  const admin=makeAdminHandler({env,store:db,notifier:async()=>'sent'});
  async function call(action,cookie='',body,query={}){
   const res={setHeader(name,value){if(name==='Set-Cookie')this.cookie=value.split(';')[0];},
    status(code){this.code=code;return this;},json(data){this.data=data;}};
   await admin({method:body?'POST':'GET',body,query:{action,...query},headers:{
    host:'fixture.test',origin:'https://fixture.test','content-type':'application/json',cookie
   }},res);
   return res;
  }
  const setupKey=(await pg.query('select public.portal_staff_create_setup_key() as key')).rows[0].key;
  const password=env.ADMIN_PASSWORD;
  const {cookie:legacy}=await call('login','',{password});
  const owner=await call('staff-setup-finish',legacy,{
   setupKey,password,name:'Dirección de prueba',title:'Gerencia',pin:'074926',confirmPin:'074926'
  });
  if(owner.code!==200)throw Error('No se pudo preparar la cuenta ficticia.');
  return {...setup,call,owner};
 }catch(error){await pg.close();throw error;}
}
