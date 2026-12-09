-- Ejecuta después de portal-agenda.sql en el SQL Editor de Supabase.
begin;

insert into storage.buckets(id,name,public,file_size_limit)
values('portal-task-files','portal-task-files',false,52428800)
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit;

-- El portal emite enlaces firmados. Las políticas generales de otros buckets no aplican aquí.
drop policy if exists portal_task_files_private on storage.objects;
create policy portal_task_files_private on storage.objects as restrictive for all to anon,authenticated
 using (bucket_id<>'portal-task-files') with check (bucket_id<>'portal-task-files');

create or replace function public.portal_task_attachment_keys(p_task uuid,p_file text,p_deleted boolean)
returns jsonb language sql stable security definer set search_path='' as $$
 select case when exists(select 1 from public.portal_tasks where id=p_task)=p_deleted then null else (
  select coalesce(jsonb_agg(jsonb_build_object(
   'key',split_part(o.name,'/',2),'size',o.metadata->'size'
  ) order by o.created_at,o.name),'[]'::jsonb)
  from storage.objects o
  where o.bucket_id='portal-task-files' and o.name like p_task::text||'/%'
   and (p_file is null or o.name=p_task::text||'/'||p_file)
 ) end;
$$;

revoke all on function public.portal_task_attachment_keys(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.portal_task_attachment_keys(uuid,text,boolean) to service_role;
notify pgrst,'reload schema';
commit;
