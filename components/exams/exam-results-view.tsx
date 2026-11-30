import { notFound, redirect } from "next/navigation";
import { getExamResults, localizeRows } from "@/lib/data/exam-results";
import { ResultsRefresh } from "@/components/exams/results-refresh";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { isTimed } from "@/lib/exams/timing";

const MAX_ROWS_ON_PAGE = 200;

function fmt(d: Date | null) {
  return d ? `${d.toISOString().slice(0, 16).replace("T", " ")}` : "—";
}

/** Shared server view for /app/admin|instructor/courses/[id]/exams/[examId]/results. */
export async function ExamResultsView({
  courseId,
  examId,
  locale,
  role,
}: {
  courseId: string;
  examId: string;
  locale: string;
  role: "admin" | "instructor";
}) {
  const isAr = locale === "ar";
  const base = `/app/${role}/courses/${courseId}/exams`;
  const back = (
    <Link href={base} className="text-sm text-primary hover:underline">
      {isAr ? "← العودة إلى الامتحانات" : "← Back to exams"}
    </Link>
  );

  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuid.test(examId)) notFound();

  const res = await getExamResults(examId);
  if (res.status === "unauthenticated") redirect(`/${locale}/sign-in`);
  if (res.status === "forbidden") redirect(`/${locale}/app`);
  if (res.status === "not_found") notFound();
  if (res.status === "ok" && res.exam.courseId !== courseId) notFound();

  if (res.status === "error") {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        {back}
        <Alert variant="destructive">
          {isAr ? "تعذّر تحميل النتائج الآن. حدّث الصفحة بعد قليل." : "Couldn't load the results right now. Refresh the page in a moment."}
        </Alert>
        <ResultsRefresh isAr={isAr} />
      </div>
    );
  }

  const rows = localizeRows(res.rows, isAr);
  const shown = rows.slice(0, MAX_ROWS_ON_PAGE);
  const passedCount = rows.filter((r) => r.passed).length;
  const scored = rows.filter((r) => r.scorePercent != null);
  const avg = scored.length ? Math.round((scored.reduce((s, r) => s + (r.scorePercent ?? 0), 0) / scored.length) * 10) / 10 : null;
  const title = isAr ? res.exam.titleAr : res.exam.titleEn;
  const dl = (format: "xlsx" | "csv") => `/${locale}/app/exam-export/${examId}?format=${format}`;
  const linkCls = "inline-flex h-9 items-center justify-center rounded-md border border-border px-3 text-sm font-medium hover:bg-muted";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div>
        {back}
        <h1 className="mt-2 break-words text-2xl font-semibold">
          {isAr ? "نتائج: " : "Results: "}
          {title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant={isTimed(res.exam.durationMinutes) ? "accent" : "muted"}>
            {isTimed(res.exam.durationMinutes) ? (isAr ? `${res.exam.durationMinutes} دقيقة` : `${res.exam.durationMinutes} min`) : isAr ? "بدون وقت" : "Untimed"}
          </Badge>
          <span>{isAr ? `النجاح ${res.exam.passingScore}%` : `Pass mark ${res.exam.passingScore}%`}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [isAr ? "أنهوا الامتحان" : "Finished", rows.length],
          [isAr ? "ناجحون" : "Passed", passedCount],
          [isAr ? "متوسط الدرجة" : "Average score", avg == null ? "—" : `${avg}%`],
          [isAr ? "قيد الأداء" : "In progress", res.inProgress],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="flex flex-col gap-1 py-4">
              <span className="text-xs text-muted-foreground">{label}</span>
              <span dir="ltr" className="text-2xl font-semibold tabular-nums">
                {value}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-md border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
        <ResultsRefresh isAr={isAr} />
        <div className="flex flex-wrap gap-2">
          <a href={dl("xlsx")} className={linkCls} download>
            {isAr ? "تنزيل Excel (.xlsx)" : "Download Excel (.xlsx)"}
          </a>
          <a href={dl("csv")} className={linkCls} download>
            {isAr ? "تنزيل CSV" : "Download CSV"}
          </a>
        </div>
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        {isAr
          ? "الملف يُنشأ عند الضغط على التنزيل من أحدث البيانات، فيشمل كل من أنهى الامتحان حتى تلك اللحظة."
          : "The file is generated from live data when you click download, so it includes everyone who has finished up to that moment."}
      </p>

      {rows.length === 0 ? (
        <EmptyState
          compact
          title={isAr ? "لم ينهِ أحد الامتحان بعد" : "Nobody has finished this exam yet"}
          description={isAr ? "ستظهر الأسماء هنا تلقائيًا فور تسليم أول طالب." : "Names appear here automatically as soon as the first student submits."}
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[34rem] border-collapse text-sm">
              <thead className="bg-muted text-start text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-start font-medium">{isAr ? "الاسم" : "Name"}</th>
                  <th className="px-3 py-2 text-start font-medium">{isAr ? "الكود" : "Code"}</th>
                  <th className="px-3 py-2 text-start font-medium">{isAr ? "الدرجة" : "Score"}</th>
                  <th className="px-3 py-2 text-start font-medium">{isAr ? "النتيجة" : "Result"}</th>
                  <th className="px-3 py-2 text-start font-medium">{isAr ? "المحاولات" : "Attempts"}</th>
                  <th className="px-3 py-2 text-start font-medium">{isAr ? "التسليم (UTC)" : "Submitted (UTC)"}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={`${r.genhexId}-${r.name}`} className="border-t border-border">
                    <td className="px-3 py-2 font-medium">{r.name}</td>
                    <td dir="ltr" className="px-3 py-2 text-start font-mono text-xs">{r.genhexId}</td>
                    <td dir="ltr" className="px-3 py-2 text-start tabular-nums">{r.scorePercent == null ? "—" : `${r.scorePercent}%`}</td>
                    <td className="px-3 py-2">
                      {r.passed == null ? "—" : <Badge variant={r.passed ? "default" : "muted"}>{r.passed ? (isAr ? "ناجح" : "Pass") : isAr ? "راسب" : "Fail"}</Badge>}
                    </td>
                    <td dir="ltr" className="px-3 py-2 text-start tabular-nums">{r.attemptsUsed}</td>
                    <td dir="ltr" className="px-3 py-2 text-start tabular-nums">{fmt(r.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > shown.length && (
            <p className="text-xs text-muted-foreground">
              {isAr ? `يعرض أول ${shown.length} من ${rows.length}. الملف المُنزَّل يحتوي الجميع.` : `Showing the first ${shown.length} of ${rows.length}. The downloaded file contains everyone.`}
            </p>
          )}
        </>
      )}
    </div>
  );
}
