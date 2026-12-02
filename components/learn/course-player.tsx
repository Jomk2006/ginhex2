"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { ChevronLeft, ChevronRight, CheckCircle2 } from "lucide-react";
import { LessonSidebar } from "@/components/learn/lesson-sidebar";
import { YouTubePlayer } from "@/components/learn/youtube-player";
import { GoogleDrivePlayer } from "@/components/learn/google-drive-player";
import { MaterialsList, type ResolvedResource } from "@/components/learn/materials-list";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { updateLessonProgressAction } from "@/actions/progress";
import { LESSON_COMPLETION_THRESHOLD } from "@/types/domain";
import type { VideoSource } from "@/types/domain";

interface PlayerLesson {
  id: string;
  title_en: string;
  title_ar: string;
  video_source: VideoSource;
  youtube_video_id: string | null;
  drive_url: string | null;
  duration_seconds: number;
  watchedSeconds: number;
  isCompleted: boolean;
}

interface PlayerModule {
  id: string;
  title_en: string;
  title_ar: string;
  lessons: PlayerLesson[];
}

export function CoursePlayer({
  enrollmentId,
  courseSlug,
  modules,
  initialLessonId,
  materialsByLessonId,
  genhexId,
}: {
  enrollmentId: string;
  courseSlug: string;
  modules: PlayerModule[];
  initialLessonId: string;
  materialsByLessonId: Record<string, ResolvedResource[]>;
  /** Viewer's GENHEX code, read server-side from their profile; shown as the video watermark. */
  genhexId: string;
}) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [, startTransition] = useTransition();
  const [manualDenied, setManualDenied] = useState(false);

  const flatLessons = useMemo(() => modules.flatMap((m) => m.lessons), [modules]);
  const [activeLessonId, setActiveLessonId] = useState(initialLessonId);
  const [progressState, setProgressState] = useState<Record<string, { watchedSeconds: number; isCompleted: boolean }>>(
    () =>
      Object.fromEntries(
        flatLessons.map((l) => [l.id, { watchedSeconds: l.watchedSeconds, isCompleted: l.isCompleted }])
      )
  );

  // YouTube lessons whose IFrame API failed to load (auto progress unavailable).
  const [manualTrackIds, setManualTrackIds] = useState<Set<string>>(() => new Set());

  const activeLesson = flatLessons.find((l) => l.id === activeLessonId) ?? flatLessons[0];
  const activeIndex = flatLessons.findIndex((l) => l.id === activeLesson?.id);
  const prevLesson = activeIndex > 0 ? flatLessons[activeIndex - 1] : null;
  const nextLesson = activeIndex < flatLessons.length - 1 ? flatLessons[activeIndex + 1] : null;

  const isDrive = activeLesson?.video_source === "google_drive" && !!activeLesson.drive_url;
  const needsManualComplete = isDrive || (!!activeLesson && manualTrackIds.has(activeLesson.id));

  const completedCount = Object.values(progressState).filter((p) => p.isCompleted).length;
  const coursePercent = flatLessons.length > 0 ? Math.round((completedCount / flatLessons.length) * 100) : 0;

  function reportProgress(lessonId: string, seconds: number, manual = false) {
    setProgressState((prev) => ({
      ...prev,
      [lessonId]: {
        watchedSeconds: Math.max(prev[lessonId]?.watchedSeconds ?? 0, seconds),
        isCompleted: prev[lessonId]?.isCompleted || false,
      },
    }));

    startTransition(async () => {
      const result = await updateLessonProgressAction(enrollmentId, lessonId, seconds, {
        locale,
        courseSlug,
      }, manual);
      if (manual) setManualDenied(!result.ok);
      if (result.ok) {
        setProgressState((prev) => ({
          ...prev,
          [lessonId]: {
            watchedSeconds: Math.max(prev[lessonId]?.watchedSeconds ?? 0, seconds),
            isCompleted: result.isCompleted ?? prev[lessonId]?.isCompleted ?? false,
          },
        }));
      }
    });
  }

  // Manual-complete lessons have no player ticks, so mark "opened" on the server; the
  // server's time-on-page floor for "Mark as complete" counts from this report.
  const openedId = needsManualComplete && !progressState[activeLesson?.id ?? ""]?.isCompleted ? activeLesson?.id : undefined;
  useEffect(() => {
    if (openedId) void updateLessonProgressAction(enrollmentId, openedId, 0);
  }, [openedId, enrollmentId]);

  if (!activeLesson) {
    return <p className="text-muted-foreground">{isAr ? "لا توجد دروس بعد." : "No lessons yet."}</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4 lg:gap-8">
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-3">
        {activeLesson.video_source === "google_drive" && activeLesson.drive_url ? (
          <GoogleDrivePlayer key={activeLesson.id} url={activeLesson.drive_url} genhexId={genhexId} />
        ) : (
          <YouTubePlayer
            key={activeLesson.id}
            youtubeVideoId={activeLesson.youtube_video_id ?? ""}
            genhexId={genhexId}
            onProgress={(seconds) => reportProgress(activeLesson.id, seconds)}
            onTrackingUnavailable={() =>
              setManualTrackIds((prev) => new Set(prev).add(activeLesson.id))
            }
          />
        )}

        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">{isAr ? activeLesson.title_ar : activeLesson.title_en}</h1>
          <p className="text-sm text-muted-foreground">
            {progressState[activeLesson.id]?.isCompleted
              ? isAr
                ? "مكتمل"
                : "Completed"
              : isAr
                ? `شوهد ${Math.round(
                    (progressState[activeLesson.id]?.watchedSeconds ?? 0) / Math.max(activeLesson.duration_seconds, 1) * 100
                  )}% (يكتمل عند ${Math.round(LESSON_COMPLETION_THRESHOLD * 100)}%)`
                : `${Math.round(
                    ((progressState[activeLesson.id]?.watchedSeconds ?? 0) / Math.max(activeLesson.duration_seconds, 1)) * 100
                  )}% watched (completes at ${Math.round(LESSON_COMPLETION_THRESHOLD * 100)}%)`}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <Button
              variant="outline"
              className="min-h-11 flex-1 sm:flex-none"
              disabled={!prevLesson}
              onClick={() => prevLesson && setActiveLessonId(prevLesson.id)}
            >
              {isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              {isAr ? "السابق" : "Previous"}
            </Button>
            <Button
              className="min-h-11 flex-1 sm:flex-none"
              disabled={!nextLesson}
              onClick={() => nextLesson && setActiveLessonId(nextLesson.id)}
            >
              {isAr ? "التالي" : "Next"}
              {isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>

          {needsManualComplete && !progressState[activeLesson.id]?.isCompleted && (
            <Button
              variant="outline"
              className="min-h-11 w-full sm:w-fit"
              onClick={() => reportProgress(activeLesson.id, activeLesson.duration_seconds, true)}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isAr ? "تحديد كمكتمل" : "Mark as complete"}
            </Button>
          )}
          {needsManualComplete && manualDenied && (
            <p role="alert" className="text-sm text-destructive">
              {isAr
                ? "لسه ما قضيتش وقت كافي في الدرس. شاهده ثم اضغط «تحديد كمكتمل» تاني."
                : "You haven't spent enough time on this lesson yet. Watch it, then press “Mark as complete” again."}
            </p>
          )}
          {needsManualComplete && (
            <p className="text-xs text-muted-foreground">
              {isDrive
                ? isAr
                  ? "فيديوهات Google Drive لا يمكن تتبّع وقت مشاهدتها تلقائيًا — حدّد الدرس كمكتمل يدويًا بعد المشاهدة."
                  : "Google Drive videos can't auto-track watch time — mark the lesson complete manually once you've watched it."
                : isAr
                  ? "تعذّر تتبّع وقت المشاهدة تلقائيًا — حدّد الدرس كمكتمل يدويًا بعد المشاهدة."
                  : "Watch time couldn't be tracked automatically — mark the lesson complete manually once you've watched it."}
            </p>
          )}
        </div>

        <MaterialsList key={`materials-${activeLesson.id}`} resources={materialsByLessonId[activeLesson.id] ?? []} />
      </div>

      <div className="flex flex-col gap-4 lg:col-span-1">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{isAr ? "تقدّم الدورة" : "Course progress"}</span>
            <span className="font-medium">{coursePercent}%</span>
          </div>
          <Progress value={coursePercent} />
        </div>
        <LessonSidebar
          modules={modules.map((m) => ({
            ...m,
            lessons: m.lessons.map((l) => ({
              ...l,
              isCompleted: progressState[l.id]?.isCompleted ?? false,
            })),
          }))}
          activeLessonId={activeLesson.id}
          onSelect={setActiveLessonId}
        />
      </div>
    </div>
  );
}
