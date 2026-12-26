-- Verifica y refuerza únicamente las tablas propias de Jey Cee que estén instaladas.
-- Se conservan los permisos del servidor y las políticas del almacenamiento privado.
begin;
do $$
declare
 relation text;
begin
 foreach relation in array array[
  'portal_entries','portal_messages','portal_rate_limits','portal_quotes',
  'site_content','site_content_history','portal_staff','portal_staff_sessions',
  'portal_staff_activity','portal_staff_setup_key','portal_tasks','portal_task_ratings',
  'portal_task_compensation','portal_finance_entries','promotion_subscribers','reviews',
  'impulsa_campaigns','impulsa_entries','impulsa_files','impulsa_visits'
 ] loop
  if to_regclass(format('public.%I',relation)) is not null then
   execute format('alter table public.%I enable row level security',relation);
   execute format('revoke all privileges on table public.%I from public,anon,authenticated',relation);
  end if;
 end loop;
 foreach relation in array array['portal_reference_seq','portal_quote_seq','portal_staff_activity_id_seq','impulsa_entries_id_seq'] loop
  if to_regclass(format('public.%I',relation)) is not null then
   execute format('revoke all privileges on sequence public.%I from public,anon,authenticated',relation);
  end if;
 end loop;
 if to_regclass('public.reviews') is not null then
  grant select,insert on public.reviews to service_role;
 end if;
end $$;
notify pgrst,'reload schema';
commit;
