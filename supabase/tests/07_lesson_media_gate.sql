-- Behaviour test for 07 (run on a DB with seed data; ends in RAISE EXCEPTION so it rolls back).
-- Expect NOTICE lines "PASS ..." and a final exception "ROLLBACK_OK".
do $$
declare v_course uuid; v_student uuid; v_other uuid; n int;
begin
  select c.id into v_course from public.courses c where c.status = 'published'
    and exists (select 1 from public.modules m join public.lessons l on l.module_id = m.id where m.course_id = c.id and (l.youtube_video_id is not null or l.drive_url is not null))
    limit 1;
  if v_course is null then raise notice 'SKIP no published course with video'; raise exception 'ROLLBACK_OK'; end if;

  -- anon cannot read the media columns
  set local role anon;
  begin
    perform youtube_video_id from public.lessons limit 1;
    raise exception 'FAIL anon read youtube_video_id';
  exception when insufficient_privilege then reset role; raise notice 'PASS anon blocked on media columns'; end;
  begin
    perform public.get_lesson_media(v_course);
    raise exception 'FAIL anon executed get_lesson_media';
  exception when insufficient_privilege then raise notice 'PASS anon cannot execute get_lesson_media'; end;
  reset role;

  -- signed-in non-enrolled user gets zero rows
  select p.id into v_other from public.profiles p where p.role = 'student'
    and not exists (select 1 from public.enrollments e where e.student_id = p.id and e.course_id = v_course) limit 1;
  if v_other is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.get_lesson_media(v_course);
    reset role;
    if n <> 0 then raise exception 'FAIL non-enrolled got % rows', n; end if;
    raise notice 'PASS non-enrolled gets 0 rows';
  end if;

  -- enrolled student gets rows
  select e.student_id into v_student from public.enrollments e where e.course_id = v_course and e.status <> 'withdrawn' limit 1;
  if v_student is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.get_lesson_media(v_course);
    reset role;
    if n = 0 then raise exception 'FAIL enrolled got 0 rows'; end if;
    raise notice 'PASS enrolled student gets % rows', n;
  end if;
  raise exception 'ROLLBACK_OK';
end $$;
