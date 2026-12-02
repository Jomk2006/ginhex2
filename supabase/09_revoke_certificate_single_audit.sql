-- 09: revoke_certificate wrote an audit row on every call, even when the certificate
-- was already revoked (double click / retry). Audit only when a row actually changed.
create or replace function public.revoke_certificate(p_certificate_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'only admins can revoke certificates'; end if;
  update public.certificates
     set status = 'revoked', revoked_at = now(), revoked_by = auth.uid(), revoked_reason = p_reason
   where id = p_certificate_id and status = 'active';
  if found then
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (auth.uid(), 'certificate.revoked', 'certificate', p_certificate_id, jsonb_build_object('reason', p_reason));
  end if;
end $$;
