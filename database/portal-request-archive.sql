-- Ejecuta después de portal.sql para mostrar Bandeja y Archivadas en Administración.
begin;

alter table public.portal_entries add column if not exists archived_at timestamptz;
create index if not exists portal_entries_archived
 on public.portal_entries(archived_at desc,reference desc) where archived_at is not null;

create or replace function public.portal_admin_action(p_reference text,p_version integer,p_action text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare entry public.portal_entries; previous_status text; event_body text; agent_name text; agent_role text;
begin
 agent_name:=coalesce(p_payload->>'staffName',''); agent_role:=coalesce(p_payload->>'staffRole','');
 if p_action in ('reply','update') and (char_length(trim(agent_name)) not between 2 and 80 or char_length(trim(agent_role)) not between 2 and 100) then raise exception 'staff_identity_required'; end if;
 select * into entry from public.portal_entries where reference=p_reference for update;
 if not found then return null; end if;
 if entry.version<>p_version then return jsonb_build_object('conflict',true); end if;
 if p_action in ('archive','restore') then
  if (entry.archived_at is not null)=(p_action='archive') then
   return jsonb_build_object('conflict',true);
  end if;
  update public.portal_entries
   set archived_at=case when p_action='archive' then now() else null end, version=version+1
   where reference=p_reference returning * into entry;
 elsif p_action='update' then
  previous_status:=entry.status;
  update public.portal_entries set status=p_payload->>'status',assignee=p_payload->>'assignee',due_date=nullif(p_payload->>'dueDate','')::date,version=version+1,updated_at=now() where reference=p_reference returning * into entry;
  event_body:=coalesce(nullif(p_payload->>'message',''),'El equipo actualizó el estado de tu solicitud.');
  if previous_status<>entry.status or coalesce(p_payload->>'message','')<>'' then
   insert into public.portal_messages(entry_reference,author,visibility,body,status,staff_name,staff_role) values(p_reference,'staff','public',event_body,entry.status,agent_name,agent_role);
  end if;
  insert into public.portal_messages(entry_reference,author,visibility,body) values(p_reference,'system','internal','Ficha actualizada desde administración. Estado: '||entry.status||'. Responsable: '||entry.assignee||'. Fecha objetivo: '||coalesce(entry.due_date::text,'sin definir')||'.');
 elsif p_action in ('reply','note') then
  insert into public.portal_messages(entry_reference,author,visibility,body,staff_name,staff_role) values(p_reference,'staff',case when p_action='note' then 'internal' else 'public' end,p_payload->>'message',agent_name,agent_role);
  update public.portal_entries set version=version+1,updated_at=now() where reference=p_reference returning * into entry;
 else raise exception 'invalid_action'; end if;
 return to_jsonb(entry);
end $$;

create or replace function public.portal_stats() returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object(
  'orders',count(*) filter(where archived_at is null and kind='order'),
  'tickets',count(*) filter(where archived_at is null and kind='ticket'),
  'active',count(*) filter(where archived_at is null and status not in ('completed','cancelled')),
  'waiting',count(*) filter(where archived_at is null and status='waiting_client'),
  'archived',count(*) filter(where archived_at is not null)
 ) from public.portal_entries;
$$;

create or replace function public.portal_client_message(p_reference text,p_body text,p_message_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 insert into public.portal_messages(entry_reference,author,visibility,body,client_message_id)
 values(p_reference,'client','public',p_body,p_message_id) on conflict(entry_reference,client_message_id) do nothing;
 if found then
  update public.portal_entries set archived_at=null,version=version+1,updated_at=now() where reference=p_reference;
 end if;
 return true;
end $$;

revoke all on function public.portal_stats(),public.portal_client_message(text,text,uuid),
 public.portal_admin_action(text,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.portal_stats(),public.portal_client_message(text,text,uuid),
 public.portal_admin_action(text,integer,text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
