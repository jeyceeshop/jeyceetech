-- Actualiza la activación después de instalar portal-staff-accounts.sql.
-- Conserva la clave vigente, las cuentas y sus sesiones.
begin;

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

revoke all on function public.portal_staff_bootstrap(jsonb) from public, anon, authenticated;
grant execute on function public.portal_staff_bootstrap(jsonb) to service_role;
notify pgrst,'reload schema';
commit;
