-- Ejecutar después de portal.sql. Se puede volver a ejecutar para actualizar cuentas existentes.
-- Las operaciones de agenda y propuestas requieren sus migraciones respectivas.
begin;

create table if not exists public.portal_staff (
 id uuid primary key,
 username text not null unique check (username ~ '^[a-z0-9][a-z0-9._-]{2,39}$'),
 name text not null check (char_length(name) between 2 and 80),
 title text not null check (char_length(title) between 2 and 100),
 owner boolean not null default false,
 active boolean not null default true,
 permissions text[] not null default '{}' check (permissions <@ array['requests','agenda','proposals','payments','content']),
 pin_hash text not null check (pin_hash ~ '^[a-f0-9]{32}[.][a-f0-9]{64}$'),
 version integer not null default 1
);
alter table public.portal_staff add column if not exists pin_lookup text check (pin_lookup ~ '^[a-f0-9]{64}$');
create unique index if not exists portal_staff_pin_lookup on public.portal_staff(pin_lookup);
create unique index if not exists portal_staff_active_owner on public.portal_staff(owner) where owner and active;

create table if not exists public.portal_staff_sessions (
 token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
 staff_id uuid not null references public.portal_staff(id) on delete cascade,
 expires_at timestamptz not null default (now() + interval '8 hours')
);
create index if not exists portal_staff_sessions_account on public.portal_staff_sessions(staff_id);

create table if not exists public.portal_staff_setup_key (
 id boolean primary key default true check (id),
 secret_hash text not null,
 expires_at timestamptz not null
);

create table if not exists public.portal_staff_activity (
 id bigint generated always as identity primary key,
 actor_id uuid not null,
 actor_name text not null,
 actor_title text not null,
 action text not null,
 target text not null,
 created_at timestamptz not null default now()
);

alter table public.portal_staff enable row level security;
alter table public.portal_staff_sessions enable row level security;
alter table public.portal_staff_activity enable row level security;
alter table public.portal_staff_setup_key enable row level security;
revoke all on public.portal_staff, public.portal_staff_sessions, public.portal_staff_activity,
 public.portal_staff_setup_key from public, anon, authenticated;

create or replace function public.portal_staff_profile(p_staff public.portal_staff)
returns jsonb language sql immutable set search_path='' as $$
 select to_jsonb(p_staff) - array['username','pin_hash','pin_lookup','two_factor','last_otp_step'];
$$;

create or replace function public.portal_staff_access(p_token text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'pin_only', true,
  'configured', exists(select 1 from public.portal_staff where owner and active),
  'profile', (
   select public.portal_staff_profile(f)
   from public.portal_staff_sessions s join public.portal_staff f on f.id=s.staff_id
   where s.token_hash=p_token and s.expires_at>now() and f.active
  )
 );
$$;

drop function if exists public.portal_staff_credential(text);
drop function if exists public.portal_staff_open(uuid,integer,text,bigint);

create or replace function public.portal_staff_pin_credential(p_lookup text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',id,'version',version,'owner',owner,'pin_hash',pin_hash)
 from public.portal_staff where pin_lookup=p_lookup and active;
$$;

-- Los PIN anteriores se enlazan con su índice al usarse por primera vez.
create or replace function public.portal_staff_legacy_pins(p_owner_only boolean, p_include_inactive boolean)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'version',version,'owner',owner,'pin_hash',pin_hash)),'[]'::jsonb)
 from public.portal_staff
 where pin_lookup is null and (active or p_include_inactive) and (owner or not p_owner_only);
$$;

create or replace function public.portal_staff_open_pin(p_id uuid, p_version integer, p_token text, p_lookup text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare account public.portal_staff;
begin
 if p_lookup is null or p_lookup !~ '^[a-f0-9]{64}$' then return null; end if;
 select * into account from public.portal_staff where id=p_id and active and version=p_version for update;
 if not found or (account.pin_lookup is not null and account.pin_lookup<>p_lookup)
  or not exists(select 1 from public.portal_staff where owner and active) then return null; end if;
 if account.pin_lookup is null then
  update public.portal_staff set pin_lookup=p_lookup where id=p_id returning * into account;
 end if;
 delete from public.portal_staff_sessions where staff_id=p_id and expires_at<=now();
 insert into public.portal_staff_sessions(token_hash,staff_id) values(p_token,p_id);
 return public.portal_staff_profile(account);
exception when unique_violation then return null;
end $$;

create or replace function public.portal_staff_close(p_token text)
returns void language sql security definer set search_path='' as $$
 delete from public.portal_staff_sessions where token_hash=p_token;
$$;

create or replace function public.portal_staff_audit(p_staff public.portal_staff, p_action text, p_target text)
returns void language sql set search_path='' as $$
 insert into public.portal_staff_activity(actor_id,actor_name,actor_title,action,target)
 values(p_staff.id,p_staff.name,p_staff.title,p_action,p_target);
$$;

-- Solo quienes administran el proyecto pueden generar una clave de activación.
create or replace function public.portal_staff_create_setup_key()
returns text language plpgsql set search_path='' as $$
declare secret text;
begin
 perform pg_advisory_xact_lock(191473,1);
 if exists(select 1 from public.portal_staff where owner and active) then return null; end if;
 secret:=gen_random_uuid()::text;
 insert into public.portal_staff_setup_key(id,secret_hash,expires_at)
 values(true,encode(sha256(convert_to(secret,'UTF8')),'hex'),now()+interval '1 hour')
 on conflict (id) do update set secret_hash=excluded.secret_hash, expires_at=excluded.expires_at;
 return secret;
end $$;

create or replace function public.portal_staff_verify_setup_key(p_hash text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.portal_staff_setup_key where secret_hash=p_hash and expires_at>now());
$$;

create or replace function public.portal_staff_bootstrap(p_owner jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 account_id uuid:=(p_owner->>'id')::uuid;
 account_name text:=p_owner->>'name';
 profile jsonb;
 phase text:='clave';
 violated_constraint text;
begin
 perform pg_advisory_xact_lock(191473,1);
 if exists(select 1 from public.portal_staff where owner and active) then
  return jsonb_build_object('conflict',true);
 end if;

 -- La misma transacción reserva la clave, crea la cuenta y abre la sesión.
 delete from public.portal_staff_setup_key
 where id and secret_hash=p_owner->>'setupHash' and expires_at>now();
 if not found then return jsonb_build_object('setup_expired',true); end if;

 phase:='cuenta';
 insert into public.portal_staff(id,username,name,title,owner,pin_hash,pin_lookup)
 values(account_id,'cuenta-'||replace(account_id::text,'-',''),account_name,p_owner->>'title',true,p_owner->>'pin',p_owner->>'lookup');

 phase:='sesion';
 insert into public.portal_staff_sessions(token_hash,staff_id) values(p_owner->>'hash',account_id);

 phase:='actividad';
 insert into public.portal_staff_activity(actor_id,actor_name,actor_title,action,target)
 values(account_id,account_name,p_owner->>'title','owner-setup',account_name);

 phase:='perfil';
 select public.portal_staff_profile(f) into profile from public.portal_staff f where f.id=account_id;
 return profile;
exception
 when unique_violation then
  get stacked diagnostics violated_constraint=constraint_name;
  if phase='cuenta' and violated_constraint='portal_staff_pin_lookup' then
   return jsonb_build_object('pin_conflict',true);
  end if;
  if phase='cuenta' and violated_constraint='portal_staff_active_owner' then
   return jsonb_build_object('conflict',true);
  end if;
  raise;
 when cardinality_violation then
  raise exception using errcode='21000', message='Error de cardinalidad en la activación del portal',
   detail='staff-activation:'||phase;
end $$;

create or replace function public.portal_staff_directory()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(public.portal_staff_profile(f) order by owner desc,active desc,name,username),'[]'::jsonb)
 from public.portal_staff f;
$$;

create or replace function public.portal_staff_history(p_page integer)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(events) order by id desc),'[]'::jsonb)
 from (select id,actor_name,actor_title,action,target,created_at from public.portal_staff_activity
       order by id desc limit 51 offset greatest(p_page,0)::bigint*50) events;
$$;

create or replace function public.portal_staff_change(p_token text, p_action text, p_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.portal_staff; account public.portal_staff; account_id uuid; grants text[]; violated_constraint text;
begin
 select * into actor from public.portal_staff
 where id=(select staff_id from public.portal_staff_sessions where token_hash=p_token and expires_at>now())
   and owner and active for share;
 if not found or not exists(select 1 from public.portal_staff_sessions where token_hash=p_token and expires_at>now()) then
  return jsonb_build_object('forbidden',true);
 end if;
 account_id:=(p_changes->>'id')::uuid;

 if p_action in ('staff-create','staff-save') then
  select array(select jsonb_array_elements_text(p_changes->'permissions')) into grants;
 end if;
 if p_action='staff-create' then
  insert into public.portal_staff(id,username,name,title,pin_hash,pin_lookup,permissions)
  values(account_id,'cuenta-'||replace(account_id::text,'-',''),p_changes->>'name',p_changes->>'title',p_changes->>'pin',p_changes->>'lookup',grants)
  returning * into account;
 else
  select * into account from public.portal_staff where id=account_id and not owner for update;
  if not found then return null; end if;
  if account.version<>(p_changes->>'version')::integer then return jsonb_build_object('conflict',true); end if;
  case p_action
   when 'staff-save' then
    update public.portal_staff set name=p_changes->>'name', title=p_changes->>'title',
     permissions=grants, version=version+1 where id=account_id returning * into account;
   when 'staff-toggle' then
    update public.portal_staff set active=(p_changes->>'active')::boolean,version=version+1 where id=account_id returning * into account;
    delete from public.portal_staff_sessions where staff_id=account_id;
   when 'staff-pin' then
    if account.pin_lookup=p_changes->>'lookup' then return jsonb_build_object('pin_conflict',true); end if;
    update public.portal_staff set pin_hash=p_changes->>'pin',pin_lookup=p_changes->>'lookup',version=version+1 where id=account_id returning * into account;
    delete from public.portal_staff_sessions where staff_id=account_id;
   else return null;
  end case;
 end if;
 perform public.portal_staff_audit(actor,p_action,account.name);
 return public.portal_staff_profile(account);
exception when unique_violation then
 get stacked diagnostics violated_constraint=constraint_name;
 return jsonb_build_object(case when violated_constraint='portal_staff_pin_lookup' then 'pin_conflict' else 'conflict' end,true);
end $$;

-- Se reutilizan las operaciones del portal. El cambio y su registro comparten transacción.
create or replace function public.portal_staff_operation(p_token text, p_operation text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor public.portal_staff; required_permission text; audit_action text; result jsonb;
 ref text:=p_data->>'p_reference'; rec uuid:=(p_data->>'p_id')::uuid; ver integer:=(p_data->>'p_version')::integer;
 target text:=coalesce(ref,rec::text,'Sitio web');
begin
 case p_operation
  when 'portal_admin_action' then required_permission:='requests'; audit_action:=p_data->>'p_action';
  when 'portal_save_task' then required_permission:='agenda'; audit_action:='task-save';
  when 'portal_publish_content' then required_permission:='content'; audit_action:='content-save';
  when 'portal_save_quote' then required_permission:='proposals'; audit_action:='quote-save';
  when 'portal_send_quote' then required_permission:='proposals'; audit_action:='quote-send';
  when 'portal_withdraw_quote' then required_permission:='proposals'; audit_action:='quote-withdraw';
  when 'portal_confirm_quote_payment' then required_permission:='payments'; audit_action:='quote-confirm-payment';
  when 'quote-resend' then required_permission:='proposals'; audit_action:='quote-resend';
  else return jsonb_build_object('forbidden',true);
 end case;
 select * into actor from public.portal_staff
 where id=(select staff_id from public.portal_staff_sessions where token_hash=p_token and expires_at>now())
   and active for share;
 if not found or not (actor.owner or required_permission=any(actor.permissions))
   or not exists(select 1 from public.portal_staff_sessions where token_hash=p_token and expires_at>now()) then
  return jsonb_build_object('forbidden',true);
 end if;

 case p_operation
  when 'portal_admin_action' then
   result:=public.portal_admin_action(ref,ver,p_data->>'p_action',
    (p_data->'p_payload')||jsonb_build_object('staffName',actor.name,'staffRole',actor.title));
  when 'portal_save_task' then
   result:=public.portal_save_task(rec,ver,p_data->'p_task');
   target:=coalesce(result->>'title',target);
  when 'portal_publish_content' then result:=public.portal_publish_content(ver,p_data->'p_document');
  when 'portal_save_quote' then result:=public.portal_save_quote(ref,rec,ver,p_data->'p_document',p_data->>'p_hash',actor.name,actor.title);
  when 'portal_send_quote' then result:=public.portal_send_quote(ref,rec,ver,actor.name,actor.title);
  when 'portal_withdraw_quote' then result:=public.portal_withdraw_quote(ref,rec,ver);
  when 'portal_confirm_quote_payment' then result:=public.portal_confirm_quote_payment(ref,rec,ver,actor.name,actor.title);
  when 'quote-resend' then result:=jsonb_build_object('number',p_data->>'number');
 end case;
 if result is not null and not (result ?| array['conflict','locked','expired','payment_not_accepted','unknown_reference'])
   and (p_operation<>'portal_send_quote' or coalesce((result->>'firstSend')::boolean,false)) then
  perform public.portal_staff_audit(actor,audit_action,coalesce(result->>'number',result->'quote'->>'number',target));
 end if;
 return result;
end $$;

revoke all on function public.portal_staff_profile(public.portal_staff), public.portal_staff_audit(public.portal_staff,text,text)
 from public, anon, authenticated;
revoke all on function public.portal_staff_access(text), public.portal_staff_pin_credential(text), public.portal_staff_legacy_pins(boolean,boolean),
 public.portal_staff_open_pin(uuid,integer,text,text),
 public.portal_staff_close(text), public.portal_staff_bootstrap(jsonb), public.portal_staff_directory(), public.portal_staff_history(integer),
 public.portal_staff_change(text,text,jsonb), public.portal_staff_operation(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.portal_staff_access(text), public.portal_staff_pin_credential(text), public.portal_staff_legacy_pins(boolean,boolean),
 public.portal_staff_open_pin(uuid,integer,text,text),
 public.portal_staff_close(text), public.portal_staff_bootstrap(jsonb), public.portal_staff_directory(), public.portal_staff_history(integer),
 public.portal_staff_change(text,text,jsonb), public.portal_staff_operation(text,text,jsonb) to service_role;
revoke all on function public.portal_staff_create_setup_key() from public, anon, authenticated, service_role;
revoke all on function public.portal_staff_verify_setup_key(text) from public, anon, authenticated;
grant execute on function public.portal_staff_verify_setup_key(text) to service_role;
notify pgrst,'reload schema';
commit;

select public.portal_staff_create_setup_key() as clave_de_activacion;
