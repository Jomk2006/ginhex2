# GENHEX database — rebuilt from scratch

Run these **in order** in Supabase → SQL Editor (each as its own run):

1. `00_reset.sql` — **destructive**: wipes everything in the `public` schema. Keeps user accounts (auth) and uploaded files.
2. `01_schema.sql` — creates all tables, functions, triggers, RLS policies, storage buckets/policies. Existing accounts get a profile automatically (backfill).
3. `02_seed.sql` — default certificate template + makes **your** account admin. **Edit the email first.**

Later migrations (apply in order, idempotent, safe to re-run): `04_enrollment_update_guard.sql`, `05_exam_untimed.sql` (makes `exams.duration_minutes` nullable: NULL = untimed, existing exams unchanged; behaviour test in `tests/05_exam_untimed.sql`, rolls back).

After that, in the Supabase dashboard:
- Authentication → Policies/Settings → turn on **Leaked password protection**.
- (Optional) Authentication → Hooks → enable `custom_access_token_hook`. The app does **not** need it: roles are read from `profiles`.

Tested against PostgreSQL 16 with a Supabase-compatible stub (88 checks: sign-up incl. Google, roles, RLS per role, course creation, ordering, enrollment, progress, attendance, exams, certificates, events, storage, privileges).

## Supabase advisor warnings that are intentional

`get_advisors` flags the SECURITY DEFINER functions in `public` as callable via `/rest/v1/rpc`. They are reviewed and kept on purpose:

- `is_admin`, `is_instructor_of`, `is_enrolled_in`, `course_is_published`, `is_lesson_preview`, `course_of_*`: RLS policies call them as the requesting role, so `anon`/`authenticated` need EXECUTE. They only answer questions about the caller.
- `attendance_percent`, `certificate_eligibility`: check `auth.uid()` / instructor / admin / service_role inside the body and return null / false otherwise.
- `issue_certificate`, `revoke_certificate`, `promote_from_waitlist`: raise unless admin (or service_role where noted).
- `verify_certificate`: public by design (unguessable 40-hex slug).
- `register_for_event`: requires a signed-in user.

Last reviewed against the live project on 2026-11-26 by reading each function body. Behavioural tests exist for all six: issue_certificate and verify_certificate, plus attendance_percent, certificate_eligibility, revoke_certificate and promote_from_waitlist (`tests/03_behaviour_attendance_cert_waitlist.sql`, 58 checks, run 2026-11-28 on the live project inside rolled-back transactions).


## 06_url_and_storage_limits.sql
Adds an http(s)-only CHECK on `resources.external_url` and size/MIME limits on both storage buckets (materials 25 MB documents/zip; thumbnails 5 MB jpeg/png/webp). Run after 05. Idempotent.


## 07_lesson_media_gate.sql
Removes anon/authenticated SELECT on `lessons.youtube_video_id` and `lessons.drive_url`; they are returned only by `get_lesson_media(course_id)` (admin, course instructors, enrolled students of a published course). Run after 06. App code must not `select('*')` from `lessons` (permission denied); use explicit columns + the RPC (`lib/data/lesson-media.ts`). Test: `tests/07_lesson_media_gate.sql`.


## 08_perf_indexes_and_rls_initplan.sql
Indexes for 18 unindexed foreign keys and `(select auth.uid())` wrapping in RLS policies (initplan). No behaviour change; idempotent. Run after 07.

## 09 — revoke_certificate single audit row
`09_revoke_certificate_single_audit.sql`: `revoke_certificate` now writes the `certificate.revoked` audit row only when a certificate actually changed state (no duplicates on double click/retry). Applied live.

## Operations notes
- **Advisor warnings "SECURITY DEFINER executable by anon/authenticated"** (checked 2026-12-02): the RLS helper functions (`is_admin`, `is_enrolled_in`, …) must stay executable because policies call them as the signed-in role. Every function that takes a user/course id (`attendance_percent`, `certificate_eligibility`, `issue_certificate`, `revoke_certificate`, `promote_from_waitlist`, `get_lesson_media`) enforces admin / owner / instructor checks inside its body. Do not revoke EXECUTE blindly: it breaks RLS.
- **Uptime**: point an external monitor (UptimeRobot, Better Stack, …) at `GET /api/health` (200 = site + Supabase Auth reachable, 503 = not), alert by email/WhatsApp.
- **Backups**: Free-plan Supabase projects have no managed backups. Take a periodic dump from your own machine: `pg_dump "$DATABASE_URL" -Fc -f genhex-$(date +%F).dump` (connection string from the dashboard, never committed), then prove restores work by loading it into a scratch local Postgres (`pg_restore -d scratch genhex-*.dump`). Storage files are not in the dump.

## 10 — bulk certificates from Excel
`10_bulk_certificates.sql` (applied live): `certificates.student_id/course_id` are now nullable; a certificate can instead carry `holder_name_*` / `course_title_*` (CHECK `chk_certificate_subject`), plus `batch_id` → new `certificate_batches` (admin-select RLS). `verify_certificate` left-joins profiles/courses and prefers the certificate's own names. `issue_bulk_certificates(label, rows jsonb)` is admin/service-role only, 1–500 rows, all-or-nothing, writes one `certificate.batch_issued` audit row. Tested live (non-admin refused, public verify of a sheet certificate, score/name/501-row rejection, single revoke audit) inside a rolled-back DO block.

## 11 — re-issue keeps the certificate code
`11_reissue_keeps_certificate_code.sql`: `issue_certificate` no longer creates a new row after a revoke. A revoked certificate for the same student + course is reinstated (same id, number and verification link; audit action `certificate.reinstated`), an active one is returned unchanged, and only a first issuance creates a new number. Applied live; tested inside a rolled-back transaction (same id/number/slug, status active, row count unchanged, second call idempotent).

## 12 - Custom certificate templates (12_custom_certificate_templates.sql)

* `certificate_templates.design_config` may hold a v1 design (artwork URL + positioned fields: font, size, colour, text).
  Rows without it keep the classic layout. The app validates every design with zod before rendering.
* Public storage bucket `certificate-templates` (png/jpeg/webp, 6 MB); only admins can write (policies `cert_tpl_*`).
  Uploads go through `uploadTemplateArtworkAction`, which re-encodes the image to WebP with sharp.
* `certificate_design_for_slug(slug)` (anon + authenticated): design of one certificate for the public verify page.
* `set_default_certificate_template(id)` (admin): the template used for new student certificates.
* `issue_bulk_certificates(label, rows, template_id default null)`: choose the template per batch.
* Seeds the "GENHEX Python" template (same JSON as `pythonDesign()` in `lib/certificates/design.ts`).

## 13. Delete a certificate batch
`13_delete_certificate_batch.sql` adds `delete_certificate_batch(p_batch_id, p_confirm_label)` (admin only, label must match exactly, audit-logged). Apply after 12.

## 14. Email status for clear sign-in / sign-up messages
`14_auth_email_status.sql` adds `auth_email_status(email)` (none | unconfirmed | google | confirmed). Executable by service_role only; used by the server after a failed sign-in and at sign-up.
