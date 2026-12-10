-- Ejecuta después de portal-agenda.sql y portal-staff-accounts.sql en Supabase.
begin;

create table if not exists public.portal_task_ratings (
 task_id uuid primary key references public.portal_tasks(id) on delete cascade,
 stars smallint not null check (stars between 1 and 5),
 version integer not null default 1
);
alter table public.portal_task_ratings enable row level security;
revoke all on public.portal_task_ratings from public,anon,authenticated;

create or replace function public.portal_task_ratings_for_agenda(p_token text,p_tasks jsonb)
returns jsonb language sql stable security definer set search_path='' as $$
 select case when (public.portal_staff_access(p_token)->'profile'->>'owner')::boolean is not true
  then jsonb_build_object('forbidden',true)
  else (select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb)
   from public.portal_task_ratings r
   join public.portal_tasks t on t.id=r.task_id and t.status='completed'
   where r.task_id in (select jsonb_array_elements_text(p_tasks)::uuid)) end;
$$;

create or replace function public.portal_set_task_rating(
 p_token text,p_id uuid,p_task_version integer,p_version integer,p_stars integer
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor public.portal_staff; task public.portal_tasks; rating public.portal_task_ratings;
begin
 select f.* into actor from public.portal_staff_sessions s join public.portal_staff f on f.id=s.staff_id
 where s.token_hash=p_token and s.expires_at>now() and f.active and f.owner;
 if not found then return jsonb_build_object('forbidden',true); end if;
 if p_stars is null or p_stars not between 1 and 5 then return jsonb_build_object('invalid_rating',true); end if;
 select * into task from public.portal_tasks where id=p_id for update;
 if not found then return null; end if;
 if task.status<>'completed' then return jsonb_build_object('not_completed',true); end if;
 if task.version is distinct from p_task_version then return jsonb_build_object('conflict',true); end if;
 select * into rating from public.portal_task_ratings where task_id=p_id;
 if rating.stars=p_stars and rating.version in (p_version,p_version+1) then return to_jsonb(rating); end if;
 if coalesce(rating.version,0) is distinct from p_version then return jsonb_build_object('conflict',true); end if;

 insert into public.portal_task_ratings as existing(task_id,stars) values(p_id,p_stars)
 on conflict(task_id) do update set stars=excluded.stars,version=existing.version+1
 returning * into rating;
 perform public.portal_staff_audit(actor,'task-rating',task.title||' · '||p_stars||'/5');
 return to_jsonb(rating);
end $$;

revoke all on function public.portal_task_ratings_for_agenda(text,jsonb),
 public.portal_set_task_rating(text,uuid,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.portal_task_ratings_for_agenda(text,jsonb),
 public.portal_set_task_rating(text,uuid,integer,integer,integer) to service_role;
notify pgrst,'reload schema';
commit;
