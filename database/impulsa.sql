-- Ejecutar después de portal.sql y portal-staff-accounts.sql. Repetible.
begin;
create table if not exists public.impulsa_campaigns (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 phase text not null default 'draft' check (phase in ('draft','active','paused','ended')),
 starts timestamptz, ends timestamptz,
 budget integer not null check (budget between 1 and 200000),
 terms text not null, privacy text not null, reviewed boolean not null default false,
 version integer not null default 1, created timestamptz not null default now(),
 published timestamptz,
 check (phase='draft' or (starts is not null and ends is not null and starts<ends and reviewed and published is not null))
);
create unique index if not exists impulsa_one_live on public.impulsa_campaigns ((true)) where phase in ('active','paused');
create table if not exists public.impulsa_entries (
 id bigint generated always as identity primary key,
 campaign uuid not null references public.impulsa_campaigns,
 code text generated always as ('JC-IMP-'||lpad(id::text,greatest(4,length(id::text)),'0')) stored unique,
 created timestamptz not null default now(),
 version integer not null default 1,
 fields jsonb not null, utm jsonb not null, consent jsonb not null,
 nonce text unique not null, images integer not null check (images between 0 and 3),
 mail text not null default 'pending' check(mail in ('pending','sent','failed')),
 status text not null default 'received' check(status in ('received','review','shortlist','selected','rejected','delivered')),
 notes text not null default '', scores jsonb not null default '{}',
 awards jsonb not null default '[]', amount integer not null default 0 check(amount>=0),
 permission_note text not null default '', visible boolean not null default false,
 check ((status in ('selected','delivered'))=(amount>0)),
 check (not visible or (amount>0 and length(trim(permission_note))>0))
);
create unique index if not exists impulsa_email on public.impulsa_entries(campaign,lower(fields->>'email'));
create unique index if not exists impulsa_phone on public.impulsa_entries(campaign,(fields->>'phone'));
create unique index if not exists impulsa_instagram on public.impulsa_entries(campaign,lower(fields->>'instagram'));
create index if not exists impulsa_page on public.impulsa_entries(campaign,id);
create table if not exists public.impulsa_files (
 entry_id bigint references public.impulsa_entries on delete cascade,
 position integer not null, image bytea not null check(octet_length(image)<=850000),
 primary key(entry_id,position)
);
create table if not exists public.impulsa_visits (
 campaign uuid references public.impulsa_campaigns, day date, visits bigint not null,
 primary key(campaign,day)
);
alter table public.impulsa_campaigns enable row level security;
alter table public.impulsa_entries enable row level security;
alter table public.impulsa_files enable row level security;
alter table public.impulsa_visits enable row level security;
revoke all on public.impulsa_campaigns,public.impulsa_entries,public.impulsa_files,public.impulsa_visits from public,anon,authenticated;

revoke all on sequence public.impulsa_entries_id_seq from public,anon,authenticated;

-- Solo la función del servidor puede escribir. El reloj y el bloqueo de presupuesto son de PostgreSQL.
create or replace function public.impulsa(p_action text,p_data jsonb,p_token text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 c public.impulsa_campaigns;
 e public.impulsa_entries;
 result jsonb;
 total bigint;
 allocated integer;
 file_data text;
begin
 if p_action in ('public','summary') then
  select * into c from public.impulsa_campaigns where published is not null order by published desc limit 1;
  if not found then return '{}'::jsonb; end if;
  if p_action='summary' then
   return jsonb_build_object('campaign',jsonb_build_object('phase',c.phase,'budget',c.budget,'ends',c.ends),'now',now());
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('business',fields->>'business',
   'services',(select jsonb_agg(a->>'name') from jsonb_array_elements(awards) a)) order by id),'[]')
   into result from public.impulsa_entries where campaign=c.id and visible and c.phase='ended';
  return jsonb_build_object('campaign',jsonb_build_object(
   'id',c.id,'version',c.version,'phase',c.phase,'title',c.title,'budget',c.budget,
   'terms',c.terms,'privacy',c.privacy,'starts',c.starts,'ends',c.ends),'winners',result,'now',now());
 end if;
 if p_action in ('apply','visit') then
  select * into c from public.impulsa_campaigns where id=(p_data->>'campaign')::uuid for share;
  if not found or c.phase<>'active' or now()<c.starts or now()>=c.ends or c.version<>(p_data->>'version')::int then
   return '{"error":"La convocatoria cambió o no está abierta. Actualiza la página."}';
  end if;
  if p_action='visit' then
   insert into public.impulsa_visits values(c.id,(now() at time zone 'America/Panama')::date,1)
    on conflict(campaign,day) do update set visits=public.impulsa_visits.visits+1;
   return '{}';
  end if;
  begin
   insert into public.impulsa_entries(campaign,fields,utm,consent,nonce,images)
   values(c.id,p_data->'fields',p_data->'utm',
    (p_data->'consent')||jsonb_build_object('version',c.version,'terms',c.terms,'privacy',c.privacy),
    p_data->>'nonce',jsonb_array_length(p_data->'files')) returning * into e;
   insert into public.impulsa_files
    select e.id,ord,decode(f,'base64') from jsonb_array_elements_text(p_data->'files') with ordinality as files(f,ord);
  exception when unique_violation then
   return '{"error":"No se pudo registrar. Verifica si ya participaste con estos datos o solicita ayuda."}';
  end;
  return jsonb_build_object('code',e.code,'title',c.title,'ends',c.ends,'budget',c.budget);
 end if;
 if p_action='mail' then
  update public.impulsa_entries set mail=p_data->>'mail' where code=p_data->>'code';
  return '{}';
 end if;
 if (public.portal_staff_access(p_token)->'profile'->>'owner')::boolean is not true then
  return '{"forbidden":true}';
 end if;
 if p_action='list' then
  return jsonb_build_object('campaigns',(select coalesce(jsonb_agg(to_jsonb(t) order by created desc),'[]') from public.impulsa_campaigns t));
 end if;
 if p_action='save' and p_data->>'campaign' is null then
  insert into public.impulsa_campaigns(title,budget,terms,privacy) values(p_data->>'title',(p_data->>'budget')::int,p_data->>'terms',p_data->>'privacy') returning * into c;
 else
  select * into c from public.impulsa_campaigns where id=(p_data->>'campaign')::uuid for update;
  if not found then return '{"error":"Convocatoria no encontrada."}'; end if;
 end if;
 if p_action='page' then
  select coalesce(jsonb_agg(to_jsonb(t) order by id desc),'[]') into result from
   (select id,code,version,created,fields,utm,consent-'terms'-'privacy' as consent,images,mail,status,notes,scores,awards,amount,permission_note,visible
    from public.impulsa_entries where campaign=c.id and id<coalesce((p_data->>'before')::bigint,9223372036854775807)
    order by id desc limit 50) t;
  return jsonb_build_object('entries',result,'visits',(select coalesce(sum(visits),0) from public.impulsa_visits where campaign=c.id));
 end if;
 if p_action='file' then
  select encode(f.image,'base64') into file_data from public.impulsa_files f join public.impulsa_entries t on f.entry_id=t.id
   where t.campaign=c.id and t.code=p_data->>'code' and f.position=(p_data->>'position')::int;
  return jsonb_build_object('image',file_data);
 end if;
 select coalesce(sum(amount),0) into total from public.impulsa_entries where campaign=c.id;
 if p_action='save' then
  if c.version<>coalesce((p_data->>'version')::int,1) or c.phase='ended' or (c.phase<>'draft' and p_data->>'phase'='draft') then
   return '{"error":"Campaña cerrada o modificada. Vuelve a cargar."}';
  end if;
  if total>(p_data->>'budget')::int then return '{"error":"El importe es inferior al ya asignado."}'; end if;
  if p_data->>'phase' in ('active','paused') and exists(select 1 from public.impulsa_campaigns where id<>c.id and phase in ('active','paused')) then
   return '{"error":"Finaliza primero la convocatoria anterior."}';
  end if;
  update public.impulsa_campaigns set title=p_data->>'title', phase=p_data->>'phase',budget=(p_data->>'budget')::int,
   starts=(p_data->>'starts')::timestamptz,ends=(p_data->>'ends')::timestamptz,reviewed=(p_data->>'reviewed')::boolean,
   published=case when p_data->>'phase'='active' then coalesce(published,now()) else published end,
   terms=p_data->>'terms',privacy=p_data->>'privacy',version=version+1 where id=c.id returning * into c;
  return jsonb_build_object('id',c.id);
 end if;
 if p_action in ('review','resend','withdraw') then
  select * into e from public.impulsa_entries where campaign=c.id and code=p_data->>'code' for update;
  if not found or e.version<>(p_data->>'version')::int then return '{"error":"La postulación cambió. Actualiza la lista."}'; end if;
  if p_action='withdraw' then
   update public.impulsa_entries set consent=consent||jsonb_build_object(p_data->>'channel',false,(p_data->>'channel')||'_withdrawn',now()),version=version+1 where id=e.id;
   return '{}';
  end if;
  if p_action='resend' then
   return jsonb_build_object('code',e.code,'title',c.title,'ends',c.ends,'budget',c.budget,'fields',e.fields);
  end if;
  select coalesce(sum((a->>'cents')::int),0) into allocated from jsonb_array_elements(p_data->'awards') a;
  if total-e.amount+allocated>c.budget then return '{"error":"La asignación supera el presupuesto disponible."}'; end if;
  if (p_data->>'visible')::boolean and c.phase<>'ended' then return '{"error":"Finaliza la convocatoria antes de publicar."}'; end if;
  update public.impulsa_entries set status=p_data->>'status',notes=p_data->>'notes',scores=p_data->'scores',
   awards=p_data->'awards',amount=allocated,permission_note=p_data->>'permission_note',visible=(p_data->>'visible')::boolean,
   version=version+1 where id=e.id;
  return jsonb_build_object('code',e.code);
 end if;
 return '{"forbidden":true}';
end $$;
revoke all on function public.impulsa(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.impulsa(text,jsonb,text) to service_role;
notify pgrst,'reload schema';
commit;
