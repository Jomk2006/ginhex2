-- Behaviour test for 05_exam_untimed.sql. Synthetic rows only; ALWAYS ends with an
-- exception so everything rolls back. Reads (never modifies) one existing course + student id for FKs.
-- Expected: RESULT: timed_ok; untimed_ok; zero_blocked:23514; neg_blocked:23514; untimed_attempt_ok; one_open_blocked:23505
do $$
declare c uuid; s uuid; ex_t uuid; ex_u uuid; r text := ''; st text; n int;
begin
  select id into c from public.courses limit 1;
  select id into s from public.profiles where role = 'student' limit 1;
  if c is null or s is null then raise exception 'NO_COURSE_OR_STUDENT'; end if;

  insert into public.exams (course_id, title_en, title_ar, duration_minutes, passing_score_percent)
    values (c, 'T', 'ت', 30, 50) returning id into ex_t;
  r := r || 'timed_ok; ';
  insert into public.exams (course_id, title_en, title_ar, duration_minutes, passing_score_percent)
    values (c, 'U', 'ع', null, 50) returning id into ex_u;
  r := r || 'untimed_ok; ';
  begin update public.exams set duration_minutes = 0 where id = ex_t; r := r || 'zero_ALLOWED(BAD); ';
  exception when others then get stacked diagnostics st = returned_sqlstate; r := r || 'zero_blocked:' || st || '; '; end;
  begin update public.exams set duration_minutes = -5 where id = ex_t; r := r || 'neg_ALLOWED(BAD); ';
  exception when others then get stacked diagnostics st = returned_sqlstate; r := r || 'neg_blocked:' || st || '; '; end;

  insert into public.exam_attempts (exam_id, student_id, attempt_number, attendance_percent_at_start)
    values (ex_u, s, 1, 0);
  r := r || 'untimed_attempt_ok; ';
  begin
    insert into public.exam_attempts (exam_id, student_id, attempt_number, attendance_percent_at_start)
      values (ex_u, s, 2, 0);
    r := r || 'one_open_ALLOWED(BAD); ';
  exception when others then get stacked diagnostics st = returned_sqlstate; r := r || 'one_open_blocked:' || st || '; '; end;
  raise exception 'RESULT: %', r;
end $$;
