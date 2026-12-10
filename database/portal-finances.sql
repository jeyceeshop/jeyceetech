-- Ejecuta después de portal-agenda.sql y portal-staff-accounts.sql.
begin;

create table if not exists public.portal_task_compensation (
 id uuid primary key default gen_random_uuid(),
 task_id uuid unique references public.portal_tasks(id) on delete set null,
 staff_id uuid references public.portal_staff(id),
 title text not null,
 amount_cents integer check (amount_cents between 1 and 999999999),
 earned_on date,
 paid_on date,
 version integer not null default 1,
 check ((staff_id is null)=(amount_cents is null)),
 check (paid_on is null or (amount_cents is not null and earned_on is not null and paid_on>=earned_on))
);
-- Las tareas eliminadas conservan su origen aunque ya no tengan un task_id.
alter table public.portal_task_compensation add column if not exists source text not null default 'task'
 check (source='task' or (source='manual' and task_id is null and staff_id is not null
  and earned_on is not null and paid_on is not null and earned_on=paid_on));
create index if not exists portal_compensation_earned on public.portal_task_compensation(earned_on) where amount_cents is not null;
create index if not exists portal_compensation_paid on public.portal_task_compensation(paid_on) where paid_on is not null;
create index if not exists portal_compensation_staff on public.portal_task_compensation(staff_id) where staff_id is not null;

create table if not exists public.portal_finance_entries (
 id uuid primary key,
 entry_date date not null,
 kind text not null check (kind in ('income','expense')),
 title text not null check (char_length(title) between 2 and 140),
 amount_cents integer not null check (amount_cents between 1 and 999999999),
 version integer not null default 1
);
create index if not exists portal_finance_entries_date on public.portal_finance_entries(entry_date);
alter table public.portal_task_compensation enable row level security;
alter table public.portal_finance_entries enable row level security;
revoke all on public.portal_task_compensation,public.portal_finance_entries from public,anon,authenticated;

-- Las tareas completadas antes de esta migración solo tienen registrada su última actualización.
insert into public.portal_task_compensation(task_id,title,earned_on)
select id,title,timezone('America/Panama',updated_at)::date from public.portal_tasks
where status='completed' on conflict(task_id) do nothing;

create or replace function public.portal_sync_task_compensation()
returns trigger language plpgsql security definer set search_path='' as $$
declare compensation public.portal_task_compensation;
begin
 if tg_op='DELETE' then
  -- El historial de un importe generado conserva su propio título y beneficiario.
  delete from public.portal_task_compensation where task_id=old.id
   and (earned_on is null or amount_cents is null);
  return old;
 end if;

 if tg_op='UPDATE' then
  select * into compensation from public.portal_task_compensation where task_id=new.id for update;
  if compensation.amount_cents is not null and lower(btrim(new.assignee)) is distinct from lower(btrim(old.assignee)) then
   raise exception 'task_compensation_assignee_locked';
  end if;
  if compensation.paid_on is not null and new.status<>'completed' then
   raise exception 'task_compensation_paid_locked';
  end if;
 end if;

 if new.status='completed' and (tg_op='INSERT' or old.status<>'completed') then
  insert into public.portal_task_compensation as existing(task_id,title,earned_on)
  values(new.id,new.title,timezone('America/Panama',now())::date)
  on conflict(task_id) do update set title=excluded.title,earned_on=excluded.earned_on,version=existing.version+1;
 elsif tg_op='UPDATE' and (new.title is distinct from old.title or old.status='completed' and new.status<>'completed') then
  update public.portal_task_compensation
  set title=new.title,earned_on=case when new.status='completed' then earned_on end,version=version+1
  where task_id=new.id;
 end if;
 return new;
end $$;

drop trigger if exists portal_task_compensation_changes on public.portal_tasks;
create trigger portal_task_compensation_changes after insert or update of title,status,assignee on public.portal_tasks
for each row execute function public.portal_sync_task_compensation();
drop trigger if exists portal_task_compensation_delete on public.portal_tasks;
create trigger portal_task_compensation_delete before delete on public.portal_tasks
for each row execute function public.portal_sync_task_compensation();

create or replace function public.portal_finance_actor(p_token text)
returns public.portal_staff language sql stable set search_path='' as $$
 select f.* from public.portal_staff_sessions s join public.portal_staff f on f.id=s.staff_id
 where s.token_hash=p_token and s.expires_at>now() and f.active
$$;

create or replace function public.portal_task_compensation_for_agenda(p_token text,p_tasks jsonb)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor public.portal_staff:=public.portal_finance_actor(p_token);
begin
 if actor.id is null then return jsonb_build_object('forbidden',true); end if;
 return (select coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb)
  from public.portal_task_compensation c
  where c.task_id in (select jsonb_array_elements_text(p_tasks)::uuid) and c.amount_cents is not null and (actor.owner or c.staff_id=actor.id));
end $$;

create or replace function public.portal_set_task_compensation(
 p_token text,p_task uuid,p_task_version integer,p_version integer,p_staff uuid,p_amount integer
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor public.portal_staff:=public.portal_finance_actor(p_token);
 task public.portal_tasks; compensation public.portal_task_compensation;
begin
 if actor.id is null or not actor.owner then return jsonb_build_object('forbidden',true); end if;
 select * into task from public.portal_tasks where id=p_task for update;
 if not found then return null; end if;
 select * into compensation from public.portal_task_compensation where task_id=p_task for update;
 if task.version<>p_task_version or (compensation.amount_cents is not null and compensation.version<>p_version)
  or (compensation.amount_cents is null and p_version<>0) then return jsonb_build_object('conflict',true); end if;
 if compensation.paid_on is not null then return jsonb_build_object('paid_locked',true); end if;
 if p_amount is null then
  if compensation.amount_cents is null then return jsonb_build_object('conflict',true); end if;
  update public.portal_task_compensation set amount_cents=null,staff_id=null,version=version+1 where task_id=p_task;
 else
  if compensation.staff_id is not null then
   if p_staff is distinct from compensation.staff_id then return jsonb_build_object('invalid_assignee',true); end if;
  elsif not exists(select 1 from public.portal_staff where id=p_staff and active
   and lower(btrim(name))=lower(btrim(task.assignee))) then
   return jsonb_build_object('invalid_assignee',true);
  end if;
  insert into public.portal_task_compensation as existing(task_id,title,staff_id,amount_cents,earned_on)
  values(p_task,task.title,p_staff,p_amount,case when task.status='completed' then timezone('America/Panama',task.updated_at)::date end)
  on conflict(task_id) do update
   set staff_id=excluded.staff_id,amount_cents=excluded.amount_cents,version=existing.version+1;
 end if;
 perform public.portal_staff_audit(actor,'task-compensation',task.title);
 return jsonb_build_object('saved',true);
end $$;

create or replace function public.portal_set_task_payment(p_token text,p_id uuid,p_version integer,p_paid boolean,p_date date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.portal_staff:=public.portal_finance_actor(p_token); compensation public.portal_task_compensation;
begin
 if actor.id is null or not actor.owner then return jsonb_build_object('forbidden',true); end if;
 select * into compensation from public.portal_task_compensation where id=p_id and source='task' and amount_cents is not null for update;
 if not found then return null; end if;
 if compensation.version<>p_version or (compensation.paid_on is not null)=p_paid then return jsonb_build_object('conflict',true); end if;
 if p_paid and compensation.earned_on is null then return jsonb_build_object('not_earned',true); end if;
 if p_paid and (p_date is null or p_date<compensation.earned_on or p_date>timezone('America/Panama',now())::date) then
  return jsonb_build_object('invalid_payment_date',true);
 end if;
 update public.portal_task_compensation
 set paid_on=case when p_paid then p_date end,version=version+1 where id=p_id;
 perform public.portal_staff_audit(actor,case when p_paid then 'task-payment' else 'task-payment-reversed' end,compensation.title);
 return jsonb_build_object('saved',true);
end $$;

create or replace function public.portal_save_finance_entry(p_token text,p_id uuid,p_version integer,p_entry jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.portal_staff:=public.portal_finance_actor(p_token); entry public.portal_finance_entries;
begin
 if actor.id is null or not actor.owner then return jsonb_build_object('forbidden',true); end if;
 if p_entry is null then
  delete from public.portal_finance_entries where id=p_id and version=p_version returning * into entry;
 elsif p_version=0 then
  insert into public.portal_finance_entries(id,entry_date,kind,title,amount_cents)
   values(p_id,(p_entry->>'date')::date,p_entry->>'kind',p_entry->>'title',(p_entry->>'amount')::integer)
   on conflict(id) do nothing returning * into entry;
 else
  update public.portal_finance_entries set
   entry_date=(p_entry->>'date')::date,kind=p_entry->>'kind',title=p_entry->>'title',
   amount_cents=(p_entry->>'amount')::integer,version=version+1
   where id=p_id and version=p_version returning * into entry;
 end if;
 if entry.id is null then
  if exists(select 1 from public.portal_finance_entries where id=p_id) then return jsonb_build_object('conflict',true); end if;
  return null;
 end if;
 perform public.portal_staff_audit(actor,case when p_entry is null then 'finance-entry-delete' else 'finance-entry-save' end,entry.title);
 return to_jsonb(entry);
end $$;

create or replace function public.portal_finance_report(p_token text,p_month date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 actor public.portal_staff:=public.portal_finance_actor(p_token);
 next_month date:=(p_month+interval '1 month')::date;
 report jsonb;
begin
 if actor.id is null then return jsonb_build_object('forbidden',true); end if;
 with task_pay as (
 select c.id,c.task_id,c.source,c.staff_id,c.title,c.amount_cents,c.earned_on,c.paid_on,c.version,f.name as staff_name,
   coalesce(c.earned_on>=p_month and c.earned_on<next_month,false) as earned_this_month,
   coalesce(c.paid_on>=p_month and c.paid_on<next_month,false) as paid_this_month
  from public.portal_task_compensation c join public.portal_staff f on f.id=c.staff_id
  where (actor.owner or c.staff_id=actor.id)
   and ((c.earned_on>=p_month and c.earned_on<next_month) or (c.paid_on>=p_month and c.paid_on<next_month))
 )
 select jsonb_build_object(
  'payments',coalesce(jsonb_agg(to_jsonb(task_pay) order by
    greatest(case when earned_this_month then earned_on end,case when paid_this_month then paid_on end) desc,id),'[]'::jsonb),
  'earned', coalesce(sum(amount_cents) filter(where earned_this_month),0),
  'paid',coalesce(sum(amount_cents) filter(where paid_this_month),0),
  'pending',coalesce(sum(amount_cents) filter(where earned_this_month and paid_on is null),0)
 ) into report from task_pay;

 if actor.owner then
  report:=report||(select jsonb_build_object(
   'entries',coalesce(jsonb_agg(to_jsonb(e) order by e.entry_date desc,e.id),'[]'::jsonb),
   'income',coalesce(sum(e.amount_cents) filter(where e.kind='income'),0),
   'expenses',coalesce(sum(e.amount_cents) filter(where e.kind='expense'),0)
  ) from public.portal_finance_entries e where e.entry_date>=p_month and e.entry_date<next_month);
 end if;
 return report;
end $$;

revoke all on function public.portal_sync_task_compensation(),public.portal_finance_actor(text) from public,anon,authenticated,service_role;
revoke all on function public.portal_task_compensation_for_agenda(text,jsonb),
 public.portal_set_task_compensation(text,uuid,integer,integer,uuid,integer),public.portal_set_task_payment(text,uuid,integer,boolean,date),
 public.portal_save_finance_entry(text,uuid,integer,jsonb),public.portal_finance_report(text,date) from public,anon,authenticated;
grant execute on function public.portal_task_compensation_for_agenda(text,jsonb),
 public.portal_set_task_compensation(text,uuid,integer,integer,uuid,integer),public.portal_set_task_payment(text,uuid,integer,boolean,date),
 public.portal_save_finance_entry(text,uuid,integer,jsonb),public.portal_finance_report(text,date) to service_role;
-- La creación y el importe se guardan juntos, incluso si se reintenta la solicitud.
create or replace function public.portal_save_priced_task(p_token text,p_id uuid,p_task jsonb,p_staff uuid,p_amount integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor public.portal_staff:=public.portal_finance_actor(p_token);
 saved jsonb; outcome jsonb; compensation public.portal_task_compensation;
begin
 if actor.id is null or not actor.owner then return jsonb_build_object('forbidden',true); end if;
 saved:=public.portal_save_task(p_id,0,p_task);
 if saved is null or saved ?| array['conflict','unknown_reference'] then return saved; end if;
 select * into compensation from public.portal_task_compensation where task_id=p_id for update;
 if compensation.amount_cents is not null then
  if compensation.staff_id=p_staff and compensation.amount_cents=p_amount then return saved; end if;
  return jsonb_build_object('conflict',true);
 end if;
 outcome:=public.portal_set_task_compensation(p_token,p_id,(saved->>'version')::integer,0,p_staff,p_amount);
 if outcome is null or not (outcome ? 'saved') then raise exception using errcode='PFC01'; end if;
 perform public.portal_staff_audit(actor,'task-save',saved->>'title');
 return saved;
exception when sqlstate 'PFC01' then return outcome;
end $$;

create or replace function public.portal_finance_payment_options(p_token text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor public.portal_staff:=public.portal_finance_actor(p_token);
begin
 if actor.id is null or not actor.owner then return jsonb_build_object('forbidden',true); end if;
 return (with payable as (
  select c.id,c.title,c.version,c.amount_cents,c.earned_on,f.id as staff_id
  from public.portal_task_compensation c
  left join public.portal_tasks t on t.id=c.task_id
  join public.portal_staff f on f.id=c.staff_id
   or (c.staff_id is null and f.active and lower(btrim(f.name))=lower(btrim(t.assignee)))
  where c.source='task' and c.earned_on is not null and c.paid_on is null
 )
 select jsonb_build_object(
  'people',(select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'title',f.title,'active',f.active)
    order by f.name,f.id),'[]'::jsonb)
   from public.portal_staff f where f.active or exists(select 1 from payable where staff_id=f.id)),
  'tasks',(select coalesce(jsonb_agg(to_jsonb(payable) order by earned_on desc,id),'[]'::jsonb) from payable)
 ));
end $$;

create or replace function public.portal_register_task_payment(
 p_token text,p_id uuid,p_version integer,p_staff uuid,p_amount integer,p_date date
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor public.portal_staff:=public.portal_finance_actor(p_token);
 compensation public.portal_task_compensation; linked uuid; task_version integer; outcome jsonb;
begin
 if actor.id is null or not actor.owner then return jsonb_build_object('forbidden',true); end if;
 select task_id into linked from public.portal_task_compensation where id=p_id and source='task';
 if linked is not null then
  select version into task_version from public.portal_tasks where id=linked for update;
 end if;
 select * into compensation from public.portal_task_compensation where id=p_id and source='task' for update;
 if not found then return null; end if;
 if compensation.version<>p_version or compensation.paid_on is not null then return jsonb_build_object('conflict',true); end if;
 if compensation.earned_on is null then return jsonb_build_object('not_earned',true); end if;
 if compensation.amount_cents is null then
  if p_amount is null then return jsonb_build_object('missing_amount',true); end if;
  if task_version is null then return jsonb_build_object('conflict',true); end if;
  outcome:=public.portal_set_task_compensation(p_token,linked,task_version,0,p_staff,p_amount);
  if outcome is null or not (outcome ? 'saved') then return outcome; end if;
  select * into compensation from public.portal_task_compensation where id=p_id;
 elsif p_staff is distinct from compensation.staff_id then
  return jsonb_build_object('invalid_assignee',true);
 end if;
 outcome:=public.portal_set_task_payment(p_token,p_id,compensation.version,true,p_date);
 if outcome is null or not (outcome ? 'saved') then raise exception using errcode='PFC01'; end if;
 return outcome;
exception when sqlstate 'PFC01' then return outcome;
end $$;

create or replace function public.portal_save_manual_payment(p_token text,p_id uuid,p_version integer,p_payment jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor public.portal_staff:=public.portal_finance_actor(p_token);
 payment public.portal_task_compensation;
 staff uuid:=(p_payment->>'staffId')::uuid; concept text:=btrim(p_payment->>'title');
 paid date:=(p_payment->>'date')::date; cents integer:=(p_payment->>'amount')::integer;
begin
 if actor.id is null or not actor.owner then return jsonb_build_object('forbidden',true); end if;
 if p_payment is null then
  delete from public.portal_task_compensation where id=p_id and source='manual' and version=p_version returning * into payment;
 else
  if paid is null or paid>timezone('America/Panama',now())::date then
   return jsonb_build_object('invalid_manual_date',true);
  end if;
  if concept is null or char_length(concept) not between 2 and 140 or concept ~ '[[:cntrl:]]' then
   return jsonb_build_object('invalid_concept',true);
  end if;
  if not exists(select 1 from public.portal_staff f where f.id=staff and (f.active or exists(
   select 1 from public.portal_task_compensation where id=p_id and source='manual' and staff_id=staff
  ))) then return jsonb_build_object('invalid_manual_assignee',true); end if;

  if p_version=0 then
   insert into public.portal_task_compensation(id,source,staff_id,title,amount_cents,earned_on,paid_on)
   values(p_id,'manual',staff,concept,cents,paid,paid) on conflict(id) do nothing returning * into payment;
  else
   update public.portal_task_compensation set staff_id=staff,title=concept,amount_cents=cents,
    earned_on=paid,paid_on=paid,version=version+1 where id=p_id and source='manual' and version=p_version returning * into payment;
  end if;
 end if;
 if payment.id is null then
  select * into payment from public.portal_task_compensation where id=p_id and source='manual';
  if not found then return null; end if;
  if p_payment is not null and payment.version=p_version+1 and payment.staff_id=staff and payment.title=concept
   and payment.amount_cents=cents and payment.paid_on=paid then return to_jsonb(payment); end if;
  return jsonb_build_object('conflict',true);
 end if;
 perform public.portal_staff_audit(actor,case when p_payment is null then 'manual-payment-delete' else 'manual-payment-save' end,payment.title);
 return to_jsonb(payment);
end $$;

revoke all on function public.portal_save_priced_task(text,uuid,jsonb,uuid,integer),
 public.portal_finance_payment_options(text),public.portal_register_task_payment(text,uuid,integer,uuid,integer,date),
 public.portal_save_manual_payment(text,uuid,integer,jsonb)
 from public,anon,authenticated;
grant execute on function public.portal_save_priced_task(text,uuid,jsonb,uuid,integer),
 public.portal_finance_payment_options(text),public.portal_register_task_payment(text,uuid,integer,uuid,integer,date),
 public.portal_save_manual_payment(text,uuid,integer,jsonb)
 to service_role;

notify pgrst,'reload schema';
commit;
