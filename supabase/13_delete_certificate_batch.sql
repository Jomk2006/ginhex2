-- 13: Admin can delete a whole certificate batch (certificates + the batch row).
-- Safety: admin only, the caller must repeat the batch label exactly (the UI asks 3 times),
-- and the deletion is written to audit_logs. Verification links of the deleted certificates stop working.

create or replace function public.delete_certificate_batch(p_batch_id uuid, p_confirm_label text)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_label text;
  v_n integer;
begin
  if not public.is_admin() then raise exception 'only admins can delete certificate batches'; end if;

  select b.label into v_label from public.certificate_batches b where b.id = p_batch_id for update;
  if not found then raise exception 'batch not found'; end if;
  if p_confirm_label is distinct from v_label then raise exception 'confirmation label does not match'; end if;

  delete from public.certificates where batch_id = p_batch_id;
  get diagnostics v_n = row_count;
  delete from public.certificate_batches where id = p_batch_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (v_actor, 'certificate.batch_deleted', 'certificate_batch', p_batch_id,
          jsonb_build_object('label', v_label, 'deleted_certificates', v_n));
  return v_n;
end $$;

revoke execute on function public.delete_certificate_batch(uuid, text) from public, anon;
grant  execute on function public.delete_certificate_batch(uuid, text) to authenticated;
