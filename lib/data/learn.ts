import "server-only";
import { createClient } from "@/lib/supabase/server";
import { LESSON_PUBLIC_COLUMNS, NO_MEDIA, getLessonMediaMap } from "@/lib/data/lesson-media";

export async function getCourseCurriculum(courseId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("modules")
    .select(`id, title_en, title_ar, order_index, lessons(${LESSON_PUBLIC_COLUMNS})`)
    .eq("course_id", courseId)
    .order("order_index", { ascending: true });
  if (error) throw error;

  const media = await getLessonMediaMap(supabase, courseId);
  return (data ?? []).map((m) => ({
    ...m,
    lessons: (m.lessons ?? [])
      .sort((a, b) => a.order_index - b.order_index)
      .map((l) => ({ ...l, ...(media.get(l.id) ?? NO_MEDIA) })),
  }));
}

export async function getEnrollmentProgressMap(enrollmentId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lesson_progress")
    .select("*")
    .eq("enrollment_id", enrollmentId);
  if (error) throw error;

  const map = new Map<string, (typeof data)[number]>();
  for (const row of data ?? []) {
    map.set(row.lesson_id, row);
  }
  return map;
}

export async function getLessonById(lessonId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("lessons").select(LESSON_PUBLIC_COLUMNS).eq("id", lessonId).maybeSingle();
  if (error) throw error;
  return data;
}
