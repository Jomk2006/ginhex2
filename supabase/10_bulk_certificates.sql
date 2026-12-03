-- 10: Bulk certificates from an Excel sheet.
-- Recipients in a sheet may have no GENHEX account, so a certificate can now carry its own
-- holder name / course title instead of pointing at profiles/courses. Verification (QR) works
-- the same way for both kinds.

create table if not exists public.certificate_batches (
  id             uuid primary key default gen_random_uuid(),
  created_by     uuid not null references public.profiles (id),
  label          text not null check (char_length(label) between 1 and 200),
  certificate_count integer not null check (certificate_count > 0),
  created_at     timestamptz not null default now()
);
create index if not exists idx_certificate_batches_created_by on public.certificate_batches (created_by);
alter table public.certificate_batches enable row level security;
create policy cb_admin_select on public.certificate_batches for select to authenticated using ((select public.is_admin()));
revoke insert, update, delete on public.certificate_batches from authenticated, anon;

alter table public.certificates
  alter column student_id drop not null,
  alter column course_id  drop not null,
  add column if not exists holder_name_en  text,
  add column if not exists holder_name_ar  text,
  add column if not exists course_title_en text,
  add column if not exists course_title_ar text,
  add column if not exists batch_id uuid references public.certificate_batches (id);

alter table public.certificates
  add constraint chk_certificate_subject check (
    (student_id is not null and course_id is not null)
    or (holder_name_en is not null and holder_name_ar is not null
        and course_title_en is not null and course_title_ar is not null)
  );
create index if not exists idx_certificates_batch on public.certificates (batch_id) where batch_id is not null;

-- Public verification: same output shape, now also for sheet-issued certificates.
create or replace function public.verify_certificate(p_slug text)
returns table (certificate_number text, status certificate_status, issued_at timestamptz,
               student_name_en text, student_name_ar text, course_title_en text, course_title_ar text, final_score_percent numeric)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.certificate_number, c.status, c.issued_at,
         coalesce(c.holder_name_en, p.full_name_en), coalesce(c.holder_name_ar, p.full_name_ar),
         coalesce(c.course_title_en, co.title_en),   coalesce(c.course_title_ar, co.title_ar),
         c.final_score_percent
    from public.certificates c
    left join public.profiles p  on p.id  = c.student_id
    left join public.courses  co on co.id = c.course_id
   where c.verification_slug = p_slug;
$$;

-- p_rows: [{ "name_en", "name_ar", "course_en", "course_ar", "score" (0-100 or null), "issued_on" ("YYYY-MM-DD" or null) }, ...]
create or replace function public.issue_bulk_certificates(p_label text, p_rows jsonb)
returns table (batch_id uuid, certificate_id uuid)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_template uuid;
  v_batch uuid;
  v_n integer;
  r jsonb;
  v_score numeric;
  v_on date;
  v_id uuid;
begin
  if not (public.is_admin() or auth.role() = 'service_role') then raise exception 'only admins can issue certificates'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'rows must be an array'; end if;
  v_n := jsonb_array_length(p_rows);
  if v_n < 1 or v_n > 500 then raise exception 'between 1 and 500 rows are allowed'; end if;
  if p_label is null or char_length(btrim(p_label)) = 0 then raise exception 'label required'; end if;

  select t.id into v_template from public.certificate_templates t where t.is_default limit 1;
  if v_template is null then raise exception 'no default certificate template'; end if;

  insert into public.certificate_batches (created_by, label, certificate_count)
  values (coalesce(v_actor, (select id from public.profiles where role = 'admin' order by created_at limit 1)), left(btrim(p_label), 200), v_n)
  returning id into v_batch;

  for r in select * from jsonb_array_elements(p_rows) loop
    if coalesce(btrim(r->>'name_en'), '') = '' or coalesce(btrim(r->>'name_ar'), '') = ''
       or coalesce(btrim(r->>'course_en'), '') = '' or coalesce(btrim(r->>'course_ar'), '') = '' then
      raise exception 'every row needs a name and a course title';
    end if;
    if char_length(r->>'name_en') > 120 or char_length(r->>'name_ar') > 120
       or char_length(r->>'course_en') > 200 or char_length(r->>'course_ar') > 200 then
      raise exception 'name or course title too long';
    end if;
    v_score := nullif(r->>'score', '')::numeric;
    if v_score is not null and (v_score < 0 or v_score > 100) then raise exception 'score must be between 0 and 100'; end if;
    v_on := coalesce(nullif(r->>'issued_on', '')::date, current_date);

    insert into public.certificates (certificate_number, verification_slug, template_id, issued_by,
                                     final_score_percent, holder_name_en, holder_name_ar,
                                     course_title_en, course_title_ar, batch_id, issued_at)
    values (
      'GEN-' || to_char(v_on, 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
      replace(gen_random_uuid()::text, '-', '') || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
      v_template,
      coalesce(v_actor, (select id from public.profiles where role = 'admin' order by created_at limit 1)),
      v_score, btrim(r->>'name_en'), btrim(r->>'name_ar'), btrim(r->>'course_en'), btrim(r->>'course_ar'),
      v_batch, (v_on::timestamp + interval '12 hours') at time zone 'UTC'
    ) returning id into v_id;
    batch_id := v_batch; certificate_id := v_id; return next;
  end loop;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (v_actor, 'certificate.batch_issued', 'certificate_batch', v_batch, jsonb_build_object('count', v_n, 'label', left(btrim(p_label), 200)));
end $$;

revoke execute on function public.issue_bulk_certificates(text, jsonb) from public, anon;
grant  execute on function public.issue_bulk_certificates(text, jsonb) to authenticated, service_role;
