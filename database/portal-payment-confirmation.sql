-- Ejecuta este archivo en Supabase para habilitar la confirmación manual de pagos.
begin;

alter table public.portal_quotes add column if not exists paid_at timestamptz;

create or replace function public.portal_confirm_quote_payment(
 p_reference text, p_id uuid, p_version integer, p_name text, p_role text
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare quote public.portal_quotes;
begin
 perform 1 from public.portal_entries where reference=p_reference for update;
 select * into quote from public.portal_quotes where id=p_id and entry_reference=p_reference for update;
 if not found then return null; end if;
 if quote.status<>'accepted' or quote.accepted_at is null then
  return jsonb_build_object('payment_not_accepted',true);
 end if;
 if quote.paid_at is not null and p_version in (quote.version,quote.version-1) then
  return to_jsonb(quote);
 end if;
 if quote.version<>p_version then return jsonb_build_object('conflict',true); end if;
 if char_length(trim(coalesce(p_name,''))) not between 2 and 80
   or char_length(trim(coalesce(p_role,''))) not between 2 and 100 then
  raise exception 'invalid_actor';
 end if;

 update public.portal_quotes
 set paid_at=now(),updated_at=now(),version=version+1
 where id=p_id returning * into quote;
 insert into public.portal_messages(entry_reference,author,visibility,body)
 values(p_reference,'system','internal','Pago verificado manualmente para '||quote.number||' por '||trim(p_name)||' · '||trim(p_role)||'.');
 update public.portal_entries set version=version+1,updated_at=now() where reference=p_reference;
 return to_jsonb(quote);
end $$;

revoke all on function public.portal_confirm_quote_payment(text,uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.portal_confirm_quote_payment(text,uuid,integer,text,text) to service_role;
notify pgrst,'reload schema';
commit;
