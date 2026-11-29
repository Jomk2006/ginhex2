-- 04_enrollment_update_guard.sql
-- Audit finding (2026-11-29): the student UPDATE policy on public.enrollments
-- (enr_update) does not pin course_id, and column UPDATE is granted on
-- course_id / student_id / source_submission_id, while validate_application_enrollment
-- only runs on INSERT. A student could repoint their own enrollment at an
-- application-gated course, or flip a withdrawn row back to active.
--
-- Idempotent. Safe to re-run. Does not touch SQL-editor / service_role writes
-- (auth.uid() is null there) or admins.

create or replace function public.guard_enrollment_update()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- SQL editor / service_role / migrations: no end-user JWT, nothing to guard.
  if auth.uid() is null then
    return new;
  end if;

  -- Admins may do anything.
  if public.is_admin() then
    return new;
  end if;

  -- Identity of an enrollment is immutable for everyone else
  -- (students AND instructors): re-pointing it bypasses enrolment rules.
  if new.course_id is distinct from old.course_id
     or new.student_id is distinct from old.student_id
     or new.source_submission_id is distinct from old.source_submission_id
     or new.id is distinct from old.id then
    raise exception 'enrollment identity columns are immutable' using errcode = '42501';
  end if;

  -- A student cannot re-activate a withdrawn enrollment themselves
  -- (that would skip the application / approval check done on INSERT).
  if old.status = 'withdrawn'
     and new.status is distinct from old.status
     and not public.is_instructor_of(old.course_id) then
    raise exception 'withdrawn enrollments cannot be re-activated by the student' using errcode = '42501';
  end if;

  return new;
end $$;

drop trigger if exists trg_enrollment_update_guard on public.enrollments;
create trigger trg_enrollment_update_guard
  before update on public.enrollments
  for each row execute function public.guard_enrollment_update();

-- Trigger functions are never meant to be called directly.
revoke execute on function public.guard_enrollment_update() from public, anon, authenticated;
