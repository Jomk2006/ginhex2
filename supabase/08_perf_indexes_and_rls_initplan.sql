-- 08: performance advisor fixes (no behaviour change).
-- (a) covering indexes for every unindexed foreign key flagged by the linter.
-- (b) wrap auth.uid()/auth.jwt() in RLS policies with (select ...) so Postgres evaluates it
--     once per query (initplan) instead of once per row. Semantics are identical.

create index if not exists idx_aib_uploaded_by        on public.attendance_import_batches (uploaded_by);
create index if not exists idx_ar_recorded_by         on public.attendance_records (recorded_by);
create index if not exists idx_as_created_by          on public.attendance_sessions (created_by);
create index if not exists idx_certs_course           on public.certificates (course_id);
create index if not exists idx_certs_issued_by        on public.certificates (issued_by);
create index if not exists idx_certs_revoked_by       on public.certificates (revoked_by);
create index if not exists idx_certs_template         on public.certificates (template_id);
create index if not exists idx_courses_app_form       on public.courses (application_form_id);
create index if not exists idx_enr_source_submission  on public.enrollments (source_submission_id);
create index if not exists idx_evreg_user             on public.event_registrations (user_id);
create index if not exists idx_events_created_by      on public.events (created_by);
create index if not exists idx_events_reg_form        on public.events (registration_form_id);
create index if not exists idx_eans_graded_by         on public.exam_answers (graded_by);
create index if not exists idx_eans_question          on public.exam_answers (question_id);
create index if not exists idx_eatt_student           on public.exam_attempts (student_id);
create index if not exists idx_fsub_reviewed_by       on public.form_submissions (reviewed_by);
create index if not exists idx_forms_created_by       on public.forms (created_by);
create index if not exists idx_resources_uploaded_by  on public.resources (uploaded_by);

do $$
declare
  r record;
  new_using text;
  new_check text;
  stmt text;
begin
  for r in
    select schemaname, tablename, policyname, cmd, qual, with_check
      from pg_policies
     where schemaname = 'public'
       and (coalesce(qual, '') ~ 'auth\.(uid|jwt|role)\(\)' or coalesce(with_check, '') ~ 'auth\.(uid|jwt|role)\(\)')
  loop
    new_using := regexp_replace(r.qual,       '(?<!select )auth\.(uid|jwt|role)\(\)', '(select auth.\1())', 'g');
    new_check := regexp_replace(r.with_check, '(?<!select )auth\.(uid|jwt|role)\(\)', '(select auth.\1())', 'g');
    if new_using is not distinct from r.qual and new_check is not distinct from r.with_check then
      continue;
    end if;
    stmt := format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
    if new_using is not null then stmt := stmt || ' using (' || new_using || ')'; end if;
    if new_check is not null then stmt := stmt || ' with check (' || new_check || ')'; end if;
    execute stmt;
  end loop;
end $$;
