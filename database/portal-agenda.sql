-- Ejecuta después de instalar portal.sql y las propuestas comerciales. Usa el archivo completo para actualizar una agenda existente.
begin;

create table if not exists public.portal_tasks (
 id uuid primary key,
 title text not null check (char_length(title) between 2 and 120),
 description text not null default '' check (char_length(description)<=2000),
 assignee text not null check (char_length(assignee) between 2 and 100),
 kind text not null check (kind in ('task','delivery','meeting','follow_up')),
 priority text not null check (priority in ('low','normal','high')),
 status text not null check (status in ('pending','in_progress','completed','cancelled')),
 due_date date not null,
 due_time time,
 tags text[] not null default '{}' check (cardinality(tags)<=8),
 entry_reference text references public.portal_entries(reference),
 quote_number text references public.portal_quotes(number),
 version integer not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists portal_tasks_due_date on public.portal_tasks(due_date);
create index if not exists portal_entries_agenda_due_date on public.portal_entries(due_date) where due_date is not null;
alter table public.portal_tasks enable row level security;
revoke all on table public.portal_tasks from public,anon,authenticated;

create or replace function public.portal_agenda(
 p_from date, p_to date, p_assignee text, p_include_overdue boolean
) returns jsonb
language sql stable security definer set search_path='' as $$
 with items as (
  select t.due_date,t.id::text as key,to_jsonb(t)||jsonb_build_object('source','task','quick_actions',true) as item
  from public.portal_tasks t
  where (p_assignee='' or lower(trim(t.assignee))=lower(p_assignee))
  and (t.due_date between p_from and p_to
    or (p_include_overdue and t.due_date<p_from and t.status not in ('completed','cancelled')))
  union all
  select e.due_date,e.reference,jsonb_build_object(
   'source','request','title',e.service,'kind',e.kind,'status',e.status,
   'assignee',e.assignee,'due_date',e.due_date,'entry_reference',e.reference,'tags','[]'::jsonb
  )
  from public.portal_entries e
  where (p_assignee='' or lower(trim(e.assignee))=lower(p_assignee))
  and (e.due_date between p_from and p_to
    or (p_include_overdue and e.due_date<p_from and e.status not in ('completed','cancelled')))
 )
 select coalesce(jsonb_agg(item order by due_date,key),'[]'::jsonb) from items;
$$;

create or replace function public.portal_save_task(p_id uuid,p_version integer,p_task jsonb)
returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 current_task public.portal_tasks; requested public.portal_tasks; link text;
 task_action text:=p_task->>'operation'; next_status text:=p_task->>'status';
begin
 if task_action is not null then
  if p_version<1 or task_action not in ('status','delete') then
   raise exception 'invalid_task_action';
  end if;
  select * into current_task from public.portal_tasks where id=p_id for update;
  if not found then return null; end if;
  if current_task.version<>p_version then return jsonb_build_object('conflict',true); end if;
  if task_action='delete' then
   delete from public.portal_tasks where id=p_id;
  else
   if next_status is null or next_status not in ('pending','in_progress','completed','cancelled') then
    raise exception 'invalid_task_status';
   end if;
   if current_task.status=next_status then return jsonb_build_object('conflict',true); end if;
   update public.portal_tasks set status=next_status,version=version+1,updated_at=now()
   where id=p_id returning * into current_task;
  end if;
  return to_jsonb(current_task)||jsonb_build_object('source','task','quick_actions',true);
 end if;

 requested:=jsonb_populate_record(null::public.portal_tasks,p_task);
 link:=coalesce(p_task->>'link','');
 if link like 'COT-%' then
  select q.entry_reference,q.number into requested.entry_reference,requested.quote_number
  from public.portal_quotes q where q.number=link;
  if not found then return jsonb_build_object('unknown_reference',true); end if;
 elsif link<>'' then
  select e.reference into requested.entry_reference from public.portal_entries e where e.reference=link;
  if not found then return jsonb_build_object('unknown_reference',true); end if;
 end if;

 if p_version=0 then
  insert into public.portal_tasks
   (id,title,description,assignee,kind,priority,status,due_date,due_time,tags,entry_reference,quote_number)
  values
   (p_id,requested.title,requested.description,requested.assignee,requested.kind,requested.priority,
    requested.status,requested.due_date,requested.due_time,requested.tags,requested.entry_reference,requested.quote_number)
  on conflict(id) do nothing returning * into current_task;
  if found then return to_jsonb(current_task)||jsonb_build_object('source','task'); end if;
 end if;

 select * into current_task from public.portal_tasks where id=p_id for update;
 if not found then return null; end if;

 -- A retry after a committed save can reuse the previous version if the payload is identical.
 if current_task.version=p_version+1 and
   (to_jsonb(current_task)-array['id','version','created_at','updated_at'])=
   (to_jsonb(requested)-array['id','version','created_at','updated_at']) then
  return to_jsonb(current_task)||jsonb_build_object('source','task');
 end if;
 if current_task.version<>p_version then return jsonb_build_object('conflict',true); end if;

 update public.portal_tasks set
  title=requested.title,description=requested.description,assignee=requested.assignee,
  kind=requested.kind,priority=requested.priority,status=requested.status,
  due_date=requested.due_date,due_time=requested.due_time,tags=requested.tags,
  entry_reference=requested.entry_reference,quote_number=requested.quote_number,
  version=version+1,updated_at=now()
 where id=p_id returning * into current_task;
 return to_jsonb(current_task)||jsonb_build_object('source','task');
end $$;

revoke all on function public.portal_agenda(date,date,text,boolean),public.portal_save_task(uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.portal_agenda(date,date,text,boolean),public.portal_save_task(uuid,integer,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
