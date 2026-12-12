-- Después de portal.sql, portal-staff-accounts, portal-request-archive y portal-agenda.
-- Lectura por cohorte. No guarda una segunda versión de clientes, cobros ni propuestas.
begin;

create index if not exists portal_entries_created_sales on public.portal_entries(created_at desc,reference);
create index if not exists portal_tasks_followup on public.portal_tasks(entry_reference,due_date)
 where kind='follow_up' and status in ('pending','in_progress');

create or replace function public.portal_sales_pipeline(
 p_token text, p_month date, p_stage text, p_page integer
) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 actor jsonb:=public.portal_staff_access(p_token)->'profile';
 today date:=(now() at time zone 'America/Panama')::date;
 allow_agenda boolean;
begin
 if coalesce((actor->>'owner')::boolean or (actor->'permissions' ?& array['requests','proposals']),false) is not true then
  return jsonb_build_object('forbidden',true);
 end if;
 if p_page is null or p_page not between 0 and 100000 or p_stage is null or
    p_stage not in ('','new','draft','sent','changes','accepted','paid','closed','attention')
    or (p_month is not null and extract(day from p_month)<>1) then
  raise exception 'invalid_sales_filter';
 end if;
 allow_agenda:=(actor->>'owner')::boolean or actor->'permissions' ? 'agenda';
 return (
  with opportunities as (
   select e.reference,e.name,e.company,e.service,e.plan,e.assignee,e.created_at,e.archived_at,
    greatest(e.updated_at,q.updated_at) as touched,
    q.number as quote,q.sent_at,q.expires_at,
    (q.document->>'totalCents')::bigint as total_cents,
    case when q.status='accepted' and q.paid_at is not null then 'paid'
         when e.status='cancelled' then 'closed'
         when q.status='accepted' then 'accepted'
         when q.status='sent' and q.expires_at<=now() then 'changes'
         when q.status='sent' then 'sent'
         when q.status='draft' then 'draft'
         when q.id is not null then 'changes'
         else 'new' end as stage,
    case when allow_agenda then (
     select min(t.due_date) from public.portal_tasks t where t.entry_reference=e.reference
       and t.kind='follow_up' and t.status in ('pending','in_progress')
    ) end as follow_up,
    exists(select 1 from public.portal_quotes prev where prev.entry_reference=e.reference and prev.sent_at is not null) as proposed
   from public.portal_entries e
   left join lateral (
    select id,number,status,sent_at,paid_at,expires_at,updated_at,document
    from public.portal_quotes where entry_reference=e.reference
    order by (status='accepted') desc, (status='sent' and expires_at>now()) desc,
     (status='draft') desc,created_at desc,number desc limit 1
   ) q on true
   where (e.kind='order' or e.topic in ('cotizacion','asesoramiento','marketing','vip') or q.id is not null)
    and (p_month is null or (e.created_at>=p_month::timestamp at time zone 'America/Panama'
     and e.created_at<(p_month+interval '1 month') at time zone 'America/Panama'))
  ), classified as (
   select *,stage not in ('closed','paid') and archived_at is null and
    (stage='changes' or follow_up<=today or (follow_up is null and touched<=now()-interval '48 hours')
      or (stage='sent' and expires_at<=now()+interval '2 days')) is true as attention
   from opportunities
  ), filtered as (
   select * from classified where p_stage='' or stage=p_stage or (p_stage='attention' and attention)
  ), slice as (
   select * from filtered order by attention desc,follow_up asc nulls last,touched desc,reference
   limit 20 offset p_page*20
  )
  select jsonb_build_object(
   'total',count(*),'proposed',count(*) filter(where proposed),
   'accepted',count(*) filter(where stage in ('accepted','paid')),
   'paid',count(*) filter(where stage='paid'),
   'attention',count(*) filter(where attention),
   'paidCents',coalesce(sum(total_cents) filter(where stage='paid'),0),
   'matching',(select count(*) from filtered),
   'entries',coalesce((select jsonb_agg(to_jsonb(s) order by attention desc,follow_up asc nulls last,touched desc,reference) from slice s),'[]'::jsonb)
  ) from classified
 );
end $$;
revoke all on function public.portal_sales_pipeline(text,date,text,integer) from public,anon,authenticated;
grant execute on function public.portal_sales_pipeline(text,date,text,integer) to service_role;
notify pgrst,'reload schema';
commit;
