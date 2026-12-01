-- 06: defence in depth for user-supplied links and uploads.
-- 1) resource links must be http(s) (blocks javascript:/data: even if the app check is bypassed).
-- 2) storage buckets get a size cap and a MIME allowlist (the browser check alone is bypassable).
alter table public.resources
  drop constraint if exists chk_resource_external_url_http;
alter table public.resources
  add constraint chk_resource_external_url_http
  check (external_url is null or external_url ~* '^https?://');

update storage.buckets
   set file_size_limit = 25 * 1024 * 1024,
       allowed_mime_types = array[
         'application/pdf',
         'application/msword',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.ms-powerpoint',
         'application/vnd.openxmlformats-officedocument.presentationml.presentation',
         'application/vnd.ms-excel',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'application/zip', 'application/x-zip-compressed'
       ]
 where id = 'course-materials';

update storage.buckets
   set file_size_limit = 5 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'course-thumbnails';
