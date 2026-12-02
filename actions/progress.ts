"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface UpdateProgressResult {
  ok: boolean;
  isCompleted?: boolean;
}

/**
 * Records watched_seconds for a lesson. Never regresses progress (takes
 * the max of what's stored vs. what's reported, so a seek-back or a
 * stale/duplicate report can't erase completion). is_completed itself is
 * NOT set here — the `recompute_lesson_completion` trigger on
 * lesson_progress derives it server-side from watched_seconds vs. 90% of
 * lessons.duration_seconds, so a client can't fake completion.
 */
export async function updateLessonProgressAction(
  enrollmentId: string,
  lessonId: string,
  watchedSeconds: number,
  revalidate?: { locale: string; courseSlug: string },
  manual = false
): Promise<UpdateProgressResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  // Defense in depth — RLS also enforces this via enrollment_id ownership.
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, student_id, course_id")
    .eq("id", enrollmentId)
    .maybeSingle();
  if (!enrollment || enrollment.student_id !== user.id) {
    return { ok: false };
  }

  // The lesson must belong to the enrolled course; its duration caps what can be reported.
  const { data: lesson } = await supabase
    .from("lessons")
    .select("duration_seconds, modules!inner(course_id)")
    .eq("id", lessonId)
    .maybeSingle();
  if (!lesson || lesson.modules.course_id !== enrollment.course_id) return { ok: false };

  const { data: existing } = await supabase
    .from("lesson_progress")
    .select("id, watched_seconds, is_completed, last_watched_at")
    .eq("enrollment_id", enrollmentId)
    .eq("lesson_id", lessonId)
    .maybeSingle();

  // Anti-cheat. Completion is derived by a DB trigger from watched_seconds (90% of the
  // lesson duration), so what matters is how far watched_seconds may jump per call:
  //  - tracked playback (YouTube): growth is limited by real elapsed time since the previous
  //    report (2x slack for buffering/seek, capped at 15 min per call, +30s allowance), so a
  //    forged call claiming the full duration is clamped;
  //  - manual "mark as complete" (Drive lessons, or YouTube whose player failed): allowed only
  //    after the student has actually spent time on the lesson page. The player reports 0 on
  //    open (refreshing last_watched_at), and completion needs min(40% of duration, 20 min)
  //    to have passed since then. This is a time-on-page floor, not proof of watching.
  const previous = existing?.watched_seconds ?? 0;
  const elapsedSec = existing?.last_watched_at
    ? Math.max(0, (Date.now() - new Date(existing.last_watched_at).getTime()) / 1000)
    : 0;
  const requested = Math.max(0, Math.floor(Number.isFinite(watchedSeconds) ? watchedSeconds : 0));
  let nextWatched: number;
  if (manual && requested >= lesson.duration_seconds) {
    const floor = Math.min(lesson.duration_seconds * 0.4, 1200);
    if (!existing || elapsedSec < floor) return { ok: false };
    nextWatched = Math.max(previous, lesson.duration_seconds);
  } else {
    const maxGrowth = Math.ceil(Math.min(elapsedSec, 900) * 2) + 30;
    nextWatched = Math.max(previous, Math.min(requested, previous + maxGrowth, lesson.duration_seconds));
  }

  if (existing) {
    const { data, error } = await supabase
      .from("lesson_progress")
      .update({ watched_seconds: nextWatched, last_watched_at: new Date().toISOString() })
      .eq("id", existing.id)
      .select("is_completed")
      .single();
    if (error) return { ok: false };
    if (revalidate) {
      revalidatePath(`/${revalidate.locale}/app/student/courses/${revalidate.courseSlug}/learn`);
    }
    return { ok: true, isCompleted: data.is_completed };
  }

  const { data, error } = await supabase
    .from("lesson_progress")
    .insert({ enrollment_id: enrollmentId, lesson_id: lessonId, watched_seconds: nextWatched })
    .select("is_completed")
    .single();
  if (error) return { ok: false };
  if (revalidate) {
    revalidatePath(`/${revalidate.locale}/app/student/courses/${revalidate.courseSlug}/learn`);
  }
  return { ok: true, isCompleted: data.is_completed };
}
