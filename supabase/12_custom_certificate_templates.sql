-- 12: custom certificate templates.
--  * certificate_templates.design_config now may hold a v1 layout (artwork + positioned fields);
--    rows without it keep the classic GENHEX layout.
--  * public storage bucket for admin-uploaded artwork (admins write, everyone reads by URL).
--  * certificate_design_for_slug(): the public verify page gets the design of that certificate.
--  * set_default_certificate_template(): admin switches the template used for new student certificates.
--  * issue_bulk_certificates() takes an optional template id.
--  * seeds the "GENHEX Python" template.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificate-templates', 'certificate-templates', true, 6 * 1024 * 1024, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do update
   set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists cert_tpl_insert on storage.objects;
drop policy if exists cert_tpl_update on storage.objects;
drop policy if exists cert_tpl_delete on storage.objects;
create policy cert_tpl_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'certificate-templates' and (select public.is_admin()));
create policy cert_tpl_update on storage.objects for update to authenticated
  using (bucket_id = 'certificate-templates' and (select public.is_admin()));
create policy cert_tpl_delete on storage.objects for delete to authenticated
  using (bucket_id = 'certificate-templates' and (select public.is_admin()));

create or replace function public.certificate_design_for_slug(p_slug text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select t.design_config
    from public.certificates c
    join public.certificate_templates t on t.id = c.template_id
   where c.verification_slug = p_slug;
$$;
revoke execute on function public.certificate_design_for_slug(text) from public;
grant  execute on function public.certificate_design_for_slug(text) to anon, authenticated, service_role;

create or replace function public.set_default_certificate_template(p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not (public.is_admin() or auth.role() = 'service_role') then raise exception 'only admins can change the default template'; end if;
  if not exists (select 1 from public.certificate_templates where id = p_id) then raise exception 'template not found'; end if;
  update public.certificate_templates set is_default = false where is_default and id <> p_id;
  update public.certificate_templates set is_default = true where id = p_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), 'certificate.template_default', 'certificate_template', p_id, '{}'::jsonb);
end $$;
revoke execute on function public.set_default_certificate_template(uuid) from public, anon;
grant  execute on function public.set_default_certificate_template(uuid) to authenticated, service_role;

-- Bulk issuing can now pick the template (null = the default one).
drop function if exists public.issue_bulk_certificates(text, jsonb);
create or replace function public.issue_bulk_certificates(p_label text, p_rows jsonb, p_template_id uuid default null)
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

  if p_template_id is not null then
    select t.id into v_template from public.certificate_templates t where t.id = p_template_id;
    if v_template is null then raise exception 'template not found'; end if;
  else
    select t.id into v_template from public.certificate_templates t where t.is_default limit 1;
    if v_template is null then raise exception 'no default certificate template'; end if;
  end if;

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
  values (v_actor, 'certificate.batch_issued', 'certificate_batch', v_batch,
          jsonb_build_object('count', v_n, 'label', left(btrim(p_label), 200), 'template_id', v_template));
end $$;
revoke execute on function public.issue_bulk_certificates(text, jsonb, uuid) from public, anon;
grant  execute on function public.issue_bulk_certificates(text, jsonb, uuid) to authenticated, service_role;

-- Seed: the Python robot design (same JSON as pythonDesign() in lib/certificates/design.ts).
insert into public.certificate_templates (name, design_config, is_default)
select 'GENHEX Python', '{"v":1,"artwork":"/brand/certificate-python.webp","fields":{"title":{"show":false,"font":"plus-jakarta-sans","weight":700,"color":"#12254D","maxW":70,"x":50,"y":30,"size":3.4},"certifies":{"show":false,"font":"plus-jakarta-sans","weight":500,"color":"#12254D","maxW":60,"x":50,"y":40,"size":1.5},"name":{"show":true,"font":"cinzel","weight":700,"color":"#12254D","maxW":62,"x":50,"y":56.5,"size":4.2},"completed":{"show":false,"font":"plus-jakarta-sans","weight":500,"color":"#12254D","maxW":60,"x":50,"y":60,"size":1.5},"course":{"show":true,"font":"plus-jakarta-sans","weight":700,"color":"#06B9E4","maxW":66,"x":50,"y":67.7,"size":4.6,"upper":true},"subtitle":{"show":true,"font":"plus-jakarta-sans","weight":700,"color":"#12254D","maxW":50,"x":50,"y":77.3,"size":2,"text":{"ar":"١٨ ساعة تدريب","en":"18 HOURS OF TRAINING"}},"score":{"show":false,"font":"plus-jakarta-sans","weight":500,"color":"#12254D","maxW":40,"x":50,"y":82,"size":1.4},"date":{"show":true,"font":"plus-jakarta-sans","weight":500,"color":"#12254D","maxW":40,"x":50,"y":94,"size":1.15},"number":{"show":true,"font":"jetbrains-mono","weight":700,"color":"#12254D","maxW":17,"x":90.2,"y":87.6,"size":0.85},"signerName":{"show":true,"font":"plus-jakarta-sans","weight":700,"color":"#12254D","maxW":30,"x":50,"y":86.2,"size":1.8},"signerTitle":{"show":true,"font":"plus-jakarta-sans","weight":500,"color":"#12254D","maxW":30,"x":50,"y":89.4,"size":1.35},"scanLabel":{"show":true,"font":"plus-jakarta-sans","weight":700,"color":"#12254D","maxW":17,"x":90.2,"y":80.4,"size":0.95,"upper":true},"qr":{"show":true,"x":90.2,"y":70.6,"size":10.2,"color":"#12254D","radius":1.2}}}'::jsonb, false
 where not exists (select 1 from public.certificate_templates where name = 'GENHEX Python');
