-- 11: re-issuing a certificate after it was revoked must keep the SAME certificate number
-- and verification link (printed copies and QR codes stay valid). Previously a new row with
-- a new code was created. Now: an active certificate is returned as is, a revoked one is
-- reinstated (same id / number / slug), and only a first issuance creates a new row.
create or replace function public.issue_certificate(p_student_id uuid, p_course_id uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ok boolean; v_score numeric; v_template uuid; v_id uuid; v_status certificate_status;
begin
  if not (public.is_admin() or auth.role() = 'service_role') then raise exception 'only admins can issue certificates'; end if;
  select ce.eligible, ce.qualifying_score into v_ok, v_score from public.certificate_eligibility(p_student_id, p_course_id) ce;
  if not coalesce(v_ok, false) then raise exception 'student is not eligible for this certificate'; end if;

  -- Existing certificate for this student + course (prefer the active one, else the latest revoked).
  select c.id, c.status into v_id, v_status
    from public.certificates c
   where c.student_id = p_student_id and c.course_id = p_course_id
   order by (c.status = 'active') desc, c.issued_at desc
   limit 1;

  if v_id is not null then
    if v_status = 'revoked' then
      update public.certificates
         set status = 'active', revoked_at = null, revoked_by = null, revoked_reason = null,
             final_score_percent = coalesce(v_score, final_score_percent)
       where id = v_id;
      insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
      values (auth.uid(), 'certificate.reinstated', 'certificate', v_id, jsonb_build_object('student_id', p_student_id, 'course_id', p_course_id));
    end if;
    return v_id;
  end if;

  select t.id into v_template from public.certificate_templates t where t.is_default limit 1;
  if v_template is null then raise exception 'no default certificate template'; end if;
  insert into public.certificates (certificate_number, verification_slug, student_id, course_id, template_id, issued_by, final_score_percent)
  values (
    'GEN-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    replace(gen_random_uuid()::text, '-', '') || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
    p_student_id, p_course_id, v_template, coalesce(auth.uid(), (select id from public.profiles where role = 'admin' order by created_at limit 1)), v_score
  ) returning id into v_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'certificate.issued', 'certificate', v_id, jsonb_build_object('student_id', p_student_id, 'course_id', p_course_id));
  return v_id;
end $$;
