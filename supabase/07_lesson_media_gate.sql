-- 07: stop exposing lesson video identifiers (youtube_video_id, drive_url) to everyone.
-- Before: anon + any signed-in user could read them for every lesson of a published course
-- (RLS is row-level only), bypassing enrollment. Now the two columns are not selectable by
-- anon/authenticated; they are returned only by get_lesson_media() to admins, the course's
-- instructors, and students enrolled in a published course.
-- INSERT/UPDATE grants are untouched (instructors write these columns through RLS).

revoke select on public.lessons from anon, authenticated;
grant select (id, module_id, title_en, title_ar, video_source, duration_seconds, order_index, is_preview, created_at)
  on public.lessons to anon, authenticated;

create or replace function public.get_lesson_media(p_course_id uuid)
returns table (lesson_id uuid, youtube_video_id text, drive_url text)
language sql stable security definer set search_path = public, pg_temp as $$
  select l.id, l.youtube_video_id, l.drive_url
    from public.lessons l
    join public.modules m on m.id = l.module_id
   where m.course_id = p_course_id
     and (
       public.is_admin()
       or public.is_instructor_of(p_course_id)
       or (public.course_is_published(p_course_id) and public.is_enrolled_in(p_course_id))
     );
$$;

revoke all on function public.get_lesson_media(uuid) from public, anon;
grant execute on function public.get_lesson_media(uuid) to authenticated;
