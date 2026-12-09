import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fixture,env} from './managed-fixture.js';
import {makeAdminHandler} from '../server/admin.js';
import {sessionValue} from '../server/admin-auth.js';
import {taskFileStorage} from '../server/task-attachments.js';
import {taskFileLimit} from '../src/task-attachments.js';

test('private task attachments support 50 MB, preserve task boundaries and can be removed',async()=>{
 const {pg,db}=await fixture();
 try{
  await pg.exec(await readFile(new URL('../database/portal-agenda.sql',import.meta.url),'utf8'));
  await pg.exec(`create schema storage;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
   create table storage.objects(bucket_id text,name text,metadata jsonb,created_at timestamptz default now());
   alter table storage.objects enable row level security;
   grant usage on schema storage to anon,authenticated;
   grant select on storage.objects to anon,authenticated;
   create policy general_read on storage.objects for select to anon,authenticated using (true);`);
  const migration=await readFile(new URL('../database/portal-task-attachments.sql',import.meta.url),'utf8');
  await pg.exec(migration);
  await pg.exec(migration);
  const bucket=(await pg.query('select public,file_size_limit from storage.buckets')).rows[0];
  assert.deepEqual(bucket,{public:false,file_size_limit:taskFileLimit});
  const token=sessionValue(env), origin='https://fixture.supabase.co', storageCalls=[];
  const storage=taskFileStorage(origin,{Authorization:'Bearer fixture-server-key'},async(url,options)=>{
   assert.equal(options.headers.Authorization,'Bearer fixture-server-key');
   const path=new URL(url).pathname.replace('/storage/v1','');
   const data=JSON.parse(options.body);
   storageCalls.push({path,data});
   if(options.method==='DELETE'){
    assert.equal(path,'/object/portal-task-files');
    for(const key of data.prefixes)await pg.query('delete from storage.objects where name=$1',[key]);
    return Response.json([]);
   }
   const field=path.includes('/upload/')?'url':'signedURL';
   return Response.json({[field]:path+'?token=fixture-token'});
  });
  const handler=makeAdminHandler({env,store:{...db,...storage}});
  const blocked=makeAdminHandler({env,store:{...db,...storage,staffAccess:async()=>({
   configured:true,profile:{owner:false,permissions:['requests']}
  })}});
  async function call(action,data,{method=action==='task-files'?'GET':'POST',auth=true,api=handler}={}){
   const result={setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;}};
   await api({method,body:method==='POST'?data:null,query:{action,...(method==='GET'?data:{})},
    headers:{host:'jeycee.test',origin:'https://jeycee.test','content-type':'application/json',
     ...(auth?{cookie:'jeycee_admin='+token}:{})
    }},result);
   return result;
  }
  const task={id:randomUUID(),version:0,title:'Preparar propuesta',description:'',assignee:'Ana',
   kind:'task',priority:'normal',status:'pending',due_date:'2026-12-09',tags:[]};
  const other={...task,id:randomUUID()};
  assert.equal((await call('task-save',task)).code,200);
  assert.equal((await call('task-save',other)).code,200);
  const input={taskId:task.id,fileId:randomUUID(),name:'Diseño y guía.pdf',size:taskFileLimit};
  assert.equal((await call('task-files',input,{auth:false})).code,401);
  assert.equal((await call('task-file-upload',input,{api:blocked})).code,403);
  assert.equal((await call('task-file-upload',{...input,size:taskFileLimit+1})).code,413);
  assert.equal((await call('task-file-upload',{...input,name:'../guía.pdf'})).code,400);
  assert.equal((await call('task-file-upload',{...input,taskId:randomUUID()})).code,404);
  assert.equal(storageCalls.length,0);

  const prepared=await call('task-file-upload',input);
  assert.equal(prepared.code,200,JSON.stringify(prepared.body));
  const {key,url}=prepared.body, taskFile={taskId:task.id,key};
  assert.equal(url,origin+'/storage/v1/object/upload/sign/portal-task-files/'+task.id+'/'+key+'?token=fixture-token');
  assert.deepEqual((await call('task-files',input)).body,{files:[]});
  assert.equal((await call('task-file-confirm',taskFile)).code,409);
  await pg.query("insert into storage.objects(bucket_id,name,metadata) values('portal-task-files',$1,$2)",
   [task.id+'/'+key,JSON.stringify({size:input.size})]);
  const stored={key,name:input.name,size:taskFileLimit};
  assert.deepEqual((await call('task-file-confirm',taskFile)).body,{file:stored});
  assert.deepEqual((await call('task-files',input)).body,{files:[stored]});
  assert.deepEqual((await call('task-file-upload',input)).body,{uploaded:true,key});
  assert.equal((await call('task-file-download',{taskId:other.id,key})).code,404);
  assert.equal((await call('task-file-download',{...taskFile,key:'../../otro'})).code,400);
  const downloaded=await call('task-file-download',taskFile);
  assert.equal(downloaded.code,200);
  assert.equal(new URL(downloaded.body.url).searchParams.get('download'),input.name);
  assert.equal(storageCalls.at(-1).data.expiresIn,60);
  for(const role of ['anon','authenticated']){
   await pg.exec('set role '+role);
   assert.equal((await pg.query('select * from storage.objects')).rows.length,0);
   await assert.rejects(pg.query("select public.portal_task_attachment_keys($1,null,false)",[task.id]));
   await pg.exec('reset role');
  }
  assert.equal((await call('task-file-delete',taskFile)).code,200);
  assert.equal((await call('task-file-delete',taskFile)).code,200);
  assert.equal((await call('task-file-download',taskFile)).code,404);
  await pg.query("insert into storage.objects(bucket_id,name,metadata) values('portal-task-files',$1,$2)",
   [task.id+'/'+key,JSON.stringify({size:input.size})]);
  assert.equal((await call('task-action',{id:task.id,version:2,operation:'delete'})).code,409);
  assert.deepEqual((await call('task-files',input)).body,{files:[stored]});
  assert.equal((await call('task-action',{id:task.id,version:1,operation:'delete'})).code,200);
  assert.equal((await pg.query('select * from storage.objects')).rows.length,0);
  assert.equal((await call('task-files',input)).code,404);

  // A signed upload can finish just after another session deletes its task.
  await pg.query("insert into storage.objects(bucket_id,name,metadata) values('portal-task-files',$1,$2)",
   [task.id+'/'+key,JSON.stringify({size:input.size})]);
  assert.equal((await call('task-file-confirm',taskFile)).code,404);
  assert.equal((await pg.query('select * from storage.objects')).rows.length,0);
 }finally{await pg.close();}
});
