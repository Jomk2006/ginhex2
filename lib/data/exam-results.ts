import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ResultRow } from "@/lib/exams/export";

export type ExamResultsOutcome =
  | { status: "unauthenticated" }
  | { status: "forbidden" }
  | { status: "not_found" }
  | { status: "error" }
  | {
      status: "ok";
      exam: { id: string; courseId: string; titleEn: string; titleAr: string; passingScore: number; durationMinutes: number | null };
      rows: ResultRow[];
      inProgress: number;
    };

/**
 * Results for one exam. Authorisation is decided HERE (admin, or instructor of the exam's course via the
 * is_instructor_of() RPC) and every read goes through the session (SSR) client, so RLS is a second fence:
 * attempts (ea_select), profiles (profiles_select_my_students / _admin). Emails are never selected.
 */
export async function getExamResults(examId: string): Promise<ExamResultsOutcome> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "unauthenticated" };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!profile || (profile.role !== "admin" && profile.role !== "instructor")) return { status: "forbidden" };

  const { data: exam, error: examErr } = await supabase
    .from("exams")
    .select("id, course_id, title_en, title_ar, passing_score_percent, duration_minutes")
    .eq("id", examId)
    .maybeSingle();
  if (examErr) return { status: "error" };
  if (!exam) return { status: "not_found" }; // also what RLS returns for an exam the caller can't see

  if (profile.role === "instructor") {
    const { data: ok, error } = await supabase.rpc("is_instructor_of", { p_course_id: exam.course_id });
    if (error) return { status: "error" };
    if (!ok) return { status: "forbidden" };
  }

  const { data: attempts, error: attErr } = await supabase
    .from("exam_attempts")
    .select("student_id, attempt_number, status, submitted_at, score_percent, passed")
    .eq("exam_id", examId)
    .order("attempt_number", { ascending: true })
    .limit(20000);
  if (attErr) return { status: "error" };

  const list = attempts ?? [];
  const inProgress = new Set(list.filter((a) => a.status === "in_progress").map((a) => a.student_id)).size;
  const finished = list.filter((a) => a.status === "graded" || a.status === "submitted");

  const byStudent = new Map<string, typeof list>();
  for (const a of list) {
    const arr = byStudent.get(a.student_id) ?? [];
    arr.push(a);
    byStudent.set(a.student_id, arr);
  }
  const finishers = Array.from(new Set(finished.map((a) => a.student_id)));

  const names = new Map<string, { en: string; ar: string; code: string }>();
  for (let i = 0; i < finishers.length; i += 200) {
    const { data: profs, error } = await supabase
      .from("profiles")
      .select("id, full_name_en, full_name_ar, genhex_id")
      .in("id", finishers.slice(i, i + 200));
    if (error) return { status: "error" };
    for (const p of profs ?? []) names.set(p.id, { en: p.full_name_en, ar: p.full_name_ar, code: p.genhex_id });
  }

  const rows = finishers.map((sid): ResultRow & { nameEn: string; nameAr: string } => {
    const mine = byStudent.get(sid) ?? [];
    const done = mine.filter((a) => a.status === "graded" || a.status === "submitted");
    // "Best" attempt = highest score; ties go to the latest. This is what the row shows.
    const best = done.reduce((b, a) => (b == null || Number(a.score_percent ?? -1) >= Number(b.score_percent ?? -1) ? a : b), done[0]);
    const latestSubmit = done.reduce<string | null>((m, a) => (a.submitted_at && (!m || a.submitted_at > m) ? a.submitted_at : m), null);
    const n = names.get(sid);
    return {
      name: "",
      nameEn: n?.en ?? "",
      nameAr: n?.ar ?? "",
      genhexId: n?.code ?? "",
      scorePercent: best?.score_percent != null ? Number(best.score_percent) : null,
      passed: done.some((a) => a.passed) ? true : best?.passed ?? null,
      attemptsUsed: mine.length,
      submittedAt: latestSubmit ? new Date(latestSubmit) : null,
    };
  });

  return {
    status: "ok",
    exam: {
      id: exam.id,
      courseId: exam.course_id,
      titleEn: exam.title_en,
      titleAr: exam.title_ar,
      passingScore: Number(exam.passing_score_percent),
      durationMinutes: exam.duration_minutes,
    },
    rows: rows as ResultRow[],
    inProgress,
  };
}

/** Pick display name by locale and sort newest finisher first. */
export function localizeRows(rows: ResultRow[], isAr: boolean): ResultRow[] {
  return rows
    .map((r) => {
      const x = r as ResultRow & { nameEn: string; nameAr: string };
      const name = (isAr ? x.nameAr || x.nameEn : x.nameEn || x.nameAr) || "—";
      return { name, genhexId: r.genhexId, scorePercent: r.scorePercent, passed: r.passed, attemptsUsed: r.attemptsUsed, submittedAt: r.submittedAt };
    })
    .sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0));
}
