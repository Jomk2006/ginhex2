import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

/**
 * Lesson video identifiers (youtube_video_id / drive_url) are NOT selectable straight
 * from `lessons`; the database returns them only through get_lesson_media(), which
 * checks admin / course instructor / enrolled student. Always go through here.
 */
export const LESSON_PUBLIC_COLUMNS =
  "id, module_id, title_en, title_ar, video_source, duration_seconds, order_index, is_preview, created_at";

export interface LessonMedia {
  youtube_video_id: string | null;
  drive_url: string | null;
}

export async function getLessonMediaMap(
  supabase: SupabaseClient<Database>,
  courseId: string
): Promise<Map<string, LessonMedia>> {
  const { data, error } = await supabase.rpc("get_lesson_media", { p_course_id: courseId });
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.lesson_id, { youtube_video_id: r.youtube_video_id, drive_url: r.drive_url }]));
}

export const NO_MEDIA: LessonMedia = { youtube_video_id: null, drive_url: null };
