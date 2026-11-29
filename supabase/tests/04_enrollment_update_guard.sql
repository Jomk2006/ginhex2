-- Behaviour test for 04_enrollment_update_guard.sql. Run on the live project
-- (rolls back: always ends with an exception carrying the result).
-- Expected: A,B,C2 = blocked:42501; C1 = allowed; D = allowed.
-- NOTE: the picked enrollment must belong to a NON-admin student, otherwise the
-- guard (correctly) lets the write through.
do $$
declare e record; r text := ''; st text;
begin
  select en.id, en.student_id, en.course_id into e
  from public.enrollments en join public.profiles p on p.id = en.student_id
  where p.role = 'student' and en.status = 'active' limit 1;
  if e.id is null then raise exception 'NO_STUDENT_ENROLLMENT'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', e.student_id, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin update public.enrollments set course_id = gen_random_uuid() where id = e.id; r := r || 'A=ALLOWED(BAD); ';
  exception when others then get stacked diagnostics st = returned_sqlstate; r := r || 'A=blocked:' || st || '; '; end;
  begin update public.enrollments set student_id = gen_random_uuid() where id = e.id; r := r || 'B=ALLOWED(BAD); ';
  exception when others then get stacked diagnostics st = returned_sqlstate; r := r || 'B=blocked:' || st || '; '; end;
  begin update public.enrollments set status = 'withdrawn' where id = e.id; r := r || 'C1=allowed; ';
  exception when others then get stacked diagnostics st = returned_sqlstate; r := r || 'C1=blocked:' || st || '(BAD); '; end;
  begin update public.enrollments set status = 'active' where id = e.id; r := r || 'C2=ALLOWED(BAD); ';
  exception when others then get stacked diagnostics st = returned_sqlstate; r := r || 'C2=blocked:' || st || '; '; end;
  begin update public.enrollments set completed_at = completed_at where id = e.id; r := r || 'D=allowed; ';
  exception when others then get stacked diagnostics st = returned_sqlstate; r := r || 'D=blocked:' || st || '(BAD); '; end;
  reset role;
  raise exception 'RESULT: %', r;
end $$;
