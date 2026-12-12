-- 14: Lets the server tell a visitor WHY sign-in/sign-up can't proceed
-- (no account / email not confirmed / Google-only account / account exists).
-- Deliberately NOT callable by anon or authenticated: only the Next.js server (service_role)
-- uses it, and only after a failed sign-in or at sign-up, so it can't be hit directly through the REST API.

create or replace function public.auth_email_status(p_email text)
returns text
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare
  u auth.users%rowtype;
begin
  if p_email is null or char_length(p_email) > 320 then return 'none'; end if;
  select * into u from auth.users where lower(email) = lower(btrim(p_email)) limit 1;
  if not found then return 'none'; end if;
  if u.email_confirmed_at is null then return 'unconfirmed'; end if;
  if coalesce(u.encrypted_password, '') = '' then return 'google'; end if;
  return 'confirmed';
end $$;

revoke execute on function public.auth_email_status(text) from public, anon, authenticated;
grant  execute on function public.auth_email_status(text) to service_role;
