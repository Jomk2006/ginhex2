"use client";

import { useActionState, useRef, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/empty-state";
import { Link } from "@/i18n/navigation";
import { isTimed } from "@/lib/exams/timing";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  createExamAction,
  updateExamAction,
  addQuestionAction,
  deleteQuestionAction,
  setExamStatusAction,
  deleteExamAction,
  type ExamActionState,
} from "@/actions/exams";
import type { ManagerExam } from "@/lib/data/exams";

const initial: ExamActionState = {};

function errorText(state: ExamActionState, isAr: boolean) {
  if (!state.error) return null;
  const map: Record<string, [string, string]> = {
    invalidInput: ["Please check the highlighted fields.", "راجع الحقول المظلّلة."],
    notAllowed: ["You can't manage this course's exams.", "لا تملك صلاحية إدارة امتحانات هذه الدورة."],
    signInRequired: ["Your session expired — sign in again.", "انتهت الجلسة — سجّل الدخول مرة أخرى."],
    liveAttempts: [
      "A student is taking this exam right now. Change the time limit after they finish.",
      "هناك طالب يؤدي الامتحان الآن. غيّر المدة بعد أن ينتهي.",
    ],
    needOptions: ["Add at least two options and pick the correct one.", "أضف خيارين على الأقل واختر الإجابة الصحيحة."],
    generic: ["Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى."],
  };
  const [en, ar] = map[state.error] ?? map.generic;
  const code = state.fieldErrors?._code?.[0];
  return `${isAr ? ar : en}${code ? ` (code: ${code})` : ""}`;
}

const FIELD_ERRORS: Record<string, [string, string]> = {
  required: ["Required (at least 2 characters).", "مطلوب (حرفان على الأقل)."],
  tooLong: ["Too long (200 characters max).", "طويل جدًا (200 حرف كحد أقصى)."],
  range: ["Enter a valid number in the allowed range.", "أدخل رقمًا صحيحًا ضمن المدى المسموح."],
  durationRange: ["Enter whole minutes between 1 and 600.", "أدخل دقائق صحيحة بين 1 و 600."],
};

function FieldError({ state, name, isAr }: { state: ExamActionState; name: string; isAr: boolean }) {
  const code = state.fieldErrors?.[name]?.[0];
  if (!code) return null;
  const [en, ar] = FIELD_ERRORS[code] ?? FIELD_ERRORS.range;
  return (
    <p id={`${name}-err`} className="text-xs text-destructive">
      {isAr ? ar : en}
    </p>
  );
}

/** One form for create AND edit. Timed/untimed is an explicit toggle; minutes only exist when timed. */
function ExamForm({
  action,
  exam,
  isAr,
  idPrefix,
  submitLabel,
  pendingLabel,
}: {
  action: (prev: ExamActionState, fd: FormData) => Promise<ExamActionState>;
  exam?: ManagerExam;
  isAr: boolean;
  idPrefix: string;
  submitLabel: string;
  pendingLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, initial);
  const [mode, setMode] = useState<"timed" | "untimed">(exam ? (isTimed(exam.duration_minutes) ? "timed" : "untimed") : "timed");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && !exam) ref.current?.reset();
  }, [state, exam]);
  const id = (n: string) => `${idPrefix}_${n}`;
  const bad = (n: string) => (state.fieldErrors?.[n] ? true : undefined);

  return (
    <form ref={ref} action={formAction} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {state.error && (
        <div className="sm:col-span-2">
          <Alert variant="destructive">{errorText(state, isAr)}</Alert>
        </div>
      )}
      {state.ok && (
        <div className="sm:col-span-2">
          <Alert variant="success">{exam ? (isAr ? "تم حفظ التعديلات." : "Changes saved.") : isAr ? "تم إنشاء الامتحان كمسودة." : "Exam created as a draft."}</Alert>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("title_en")}>Title (English)</Label>
        <Input id={id("title_en")} name="title_en" defaultValue={exam?.title_en} required aria-invalid={bad("title_en")} aria-describedby={bad("title_en") ? "title_en-err" : undefined} />
        <FieldError state={state} name="title_en" isAr={isAr} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("title_ar")}>العنوان (عربي)</Label>
        <Input id={id("title_ar")} name="title_ar" dir="rtl" defaultValue={exam?.title_ar} required aria-invalid={bad("title_ar")} />
        <FieldError state={state} name="title_ar" isAr={isAr} />
      </div>

      <fieldset className="flex flex-col gap-2 sm:col-span-2">
        <legend className="mb-1 text-sm font-medium">{isAr ? "وقت الامتحان" : "Time limit"}</legend>
        <input type="hidden" name="time_mode" value={mode} />
        <Segmented
          label={isAr ? "وقت الامتحان" : "Time limit"}
          value={mode}
          onChange={(v) => setMode(v as "timed" | "untimed")}
          options={[
            { value: "timed", label: isAr ? "بوقت محدد" : "Timed" },
            { value: "untimed", label: isAr ? "بدون وقت" : "Untimed" },
          ]}
          className="max-w-xs"
        />
        {mode === "timed" ? (
          <div className="flex max-w-xs flex-col gap-1.5">
            <Label htmlFor={id("dur")}>{isAr ? "المدة (دقائق)" : "Duration (minutes)"}</Label>
            <Input
              id={id("dur")}
              name="duration_minutes"
              type="number"
              inputMode="numeric"
              min={1}
              max={600}
              defaultValue={exam && isTimed(exam.duration_minutes) ? exam.duration_minutes : 30}
              required
              aria-invalid={bad("duration_minutes")}
            />
            <FieldError state={state} name="duration_minutes" isAr={isAr} />
            <p className="text-xs text-muted-foreground">
              {isAr ? "يبدأ العدّ التنازلي عند بدء الطالب، ويُسلَّم الامتحان تلقائيًا عند انتهاء الوقت." : "The countdown starts when the student begins and the exam auto-submits at zero."}
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {isAr ? "لا يوجد عدّاد ولا تسليم تلقائي. يستطيع الطالب إكمال المحاولة في أي وقت حتى يضغط «سلّم»." : "No countdown and no auto-submit. The student can finish the attempt whenever they like and submits manually."}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("pass")}>{isAr ? "درجة النجاح %" : "Passing score %"}</Label>
        <Input id={id("pass")} name="passing_score_percent" type="number" inputMode="decimal" min={0} max={100} defaultValue={exam?.passing_score_percent ?? 60} required aria-invalid={bad("passing_score_percent")} />
        <FieldError state={state} name="passing_score_percent" isAr={isAr} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("att")}>{isAr ? "الحد الأدنى للحضور %" : "Minimum attendance %"}</Label>
        <Input id={id("att")} name="attendance_requirement_percent" type="number" inputMode="decimal" min={0} max={100} defaultValue={exam?.attendance_requirement_percent ?? 0} required aria-invalid={bad("attendance_requirement_percent")} />
        <FieldError state={state} name="attendance_requirement_percent" isAr={isAr} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("max")}>{isAr ? "عدد المحاولات" : "Max attempts"}</Label>
        <Input id={id("max")} name="max_attempts" type="number" inputMode="numeric" min={1} max={20} defaultValue={exam?.max_attempts ?? 1} required aria-invalid={bad("max_attempts")} />
        <FieldError state={state} name="max_attempts" isAr={isAr} />
      </div>
      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" name="counts_toward_certification" defaultChecked={exam ? exam.counts_toward_certification : true} />
        {isAr ? "يُحتسب في الشهادة" : "Counts toward the certificate"}
      </label>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function EditExam({ exam, isAr }: { exam: ManagerExam; isAr: boolean }) {
  return (
    <details className="rounded-md border border-border p-4">
      <summary className="cursor-pointer text-sm font-medium">{isAr ? "تعديل إعدادات الامتحان" : "Edit exam settings"}</summary>
      <div className="mt-4">
        <ExamForm
          action={updateExamAction.bind(null, exam.id)}
          exam={exam}
          isAr={isAr}
          idPrefix={`x${exam.id.slice(0, 6)}`}
          submitLabel={isAr ? "حفظ التعديلات" : "Save changes"}
          pendingLabel={isAr ? "جارٍ الحفظ…" : "Saving…"}
        />
      </div>
    </details>
  );
}

function NewQuestionForm({ examId, isAr }: { examId: string; isAr: boolean }) {
  const [state, action, pending] = useActionState(addQuestionAction.bind(null, examId), initial);
  const [type, setType] = useState<"mcq" | "true_false">("mcq");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="grid grid-cols-1 gap-3 rounded-md border border-border p-4 sm:grid-cols-2">
      {state.error && (
        <div className="sm:col-span-2">
          <Alert variant="destructive">{errorText(state, isAr)}</Alert>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label>{isAr ? "نوع السؤال" : "Question type"}</Label>
        <Select name="type" value={type} onChange={(e) => setType(e.target.value as "mcq" | "true_false")}>
          <option value="mcq">{isAr ? "اختيار من متعدد" : "Multiple choice"}</option>
          <option value="true_false">{isAr ? "صح / خطأ" : "True / False"}</option>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>{isAr ? "الدرجة" : "Points"}</Label>
        <Input name="points" type="number" min={0.5} step={0.5} defaultValue={1} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Question (English)</Label>
        <Input name="prompt_en" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>السؤال (عربي)</Label>
        <Input name="prompt_ar" dir="rtl" required />
      </div>

      {type === "mcq" ? (
        <fieldset className="flex flex-col gap-2 sm:col-span-2">
          <legend className="mb-1 text-sm font-medium">
            {isAr ? "الخيارات — اختر الإجابة الصحيحة" : "Options — mark the correct one"}
          </legend>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="correct_index" value={i} defaultChecked={i === 1} aria-label={`Correct option ${i}`} />
              <Input name={`option_${i}`} placeholder={`${isAr ? "خيار" : "Option"} ${i}`} />
            </div>
          ))}
        </fieldset>
      ) : (
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label>{isAr ? "الإجابة الصحيحة" : "Correct answer"}</Label>
          <Select name="correct_tf" defaultValue="true">
            <option value="true">{isAr ? "صح" : "True"}</option>
            <option value="false">{isAr ? "خطأ" : "False"}</option>
          </Select>
        </div>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" disabled={pending}>
          {isAr ? "إضافة السؤال" : "Add question"}
        </Button>
      </div>
    </form>
  );
}

const STATUS_LABEL: Record<string, [string, string]> = {
  draft: ["Draft", "مسودة"],
  published: ["Published", "منشور"],
  closed: ["Closed", "مغلق"],
};

export function ExamManager({
  courseId,
  exams,
  isAr,
  role,
}: {
  courseId: string;
  exams: ManagerExam[];
  isAr: boolean;
  role: "admin" | "instructor";
}) {
  return (
    <div className="flex flex-col gap-8">
      <Card>
        <CardHeader>
          <CardTitle>{isAr ? "امتحان جديد" : "New exam"}</CardTitle>
          <CardDescription>
            {isAr
              ? "أنشئ الامتحان كمسودة، أضف الأسئلة، ثم انشره للطلاب."
              : "Create the exam as a draft, add questions, then publish it to students."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ExamForm
            action={createExamAction.bind(null, courseId)}
            isAr={isAr}
            idPrefix="new"
            submitLabel={isAr ? "إنشاء امتحان" : "Create exam"}
            pendingLabel={isAr ? "جارٍ الإنشاء…" : "Creating…"}
          />
        </CardContent>
      </Card>

      {exams.length === 0 && (
        <EmptyState
          compact
          title={isAr ? "لا توجد امتحانات بعد" : "No exams yet"}
          description={isAr ? "أنشئ أول امتحان من النموذج أعلاه." : "Create your first exam with the form above."}
        />
      )}

      {exams.map((exam) => {
        const [stEn, stAr] = STATUS_LABEL[exam.status] ?? [exam.status, exam.status];
        const timed = isTimed(exam.duration_minutes);
        return (
          <Card key={exam.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="min-w-0 break-words">{isAr ? exam.title_ar : exam.title_en}</CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={timed ? "accent" : "muted"}>
                    {timed ? (isAr ? `${exam.duration_minutes} دقيقة` : `${exam.duration_minutes} min`) : isAr ? "بدون وقت" : "Untimed"}
                  </Badge>
                  <Badge>{isAr ? stAr : stEn}</Badge>
                </div>
              </div>
              <CardDescription>
                {isAr
                  ? `النجاح ${exam.passing_score_percent}% · حضور ${exam.attendance_requirement_percent}% · ${exam.max_attempts} محاولة · ${exam.questions.length} سؤال`
                  : `pass ${exam.passing_score_percent}% · attendance ${exam.attendance_requirement_percent}% · ${exam.max_attempts} attempt(s) · ${exam.questions.length} question(s)`}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {exam.questions.length === 0 ? (
                <p className="rounded-md bg-muted px-3 py-3 text-sm text-muted-foreground">
                  {isAr ? "لا توجد أسئلة بعد. أضف سؤالًا واحدًا على الأقل لتتمكن من النشر." : "No questions yet. Add at least one question to be able to publish."}
                </p>
              ) : (
                <ol className="flex flex-col gap-2">
                  {exam.questions.map((q, i) => (
                    <li key={q.id} className="flex flex-col gap-2 rounded-md bg-muted px-3 py-2 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                      <span className="min-w-0 break-words">
                        <span className="font-medium">{i + 1}. </span>
                        {isAr ? q.prompt_ar : q.prompt_en}
                        <span className="ms-2 text-xs text-muted-foreground">
                          ({q.points} {isAr ? "درجة" : "pts"} · {isAr ? "الصحيح" : "answer"}: {q.correct_answer})
                        </span>
                      </span>
                      {exam.status !== "published" && (
                        <form action={deleteQuestionAction.bind(null, q.id)}>
                          <Button type="submit" variant="ghost" size="sm">
                            {isAr ? "حذف" : "Delete"}
                          </Button>
                        </form>
                      )}
                    </li>
                  ))}
                </ol>
              )}

              {exam.status !== "published" && <NewQuestionForm examId={exam.id} isAr={isAr} />}
              <EditExam exam={exam} isAr={isAr} />

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {exam.status !== "published" ? (
                  <form action={setExamStatusAction.bind(null, exam.id, "published")}>
                    <Button type="submit" size="sm" disabled={exam.questions.length === 0} className="w-full sm:w-auto">
                      {isAr ? "نشر للطلاب" : "Publish to students"}
                    </Button>
                  </form>
                ) : (
                  <form action={setExamStatusAction.bind(null, exam.id, "closed")}>
                    <Button type="submit" size="sm" variant="outline" className="w-full sm:w-auto">
                      {isAr ? "إغلاق الامتحان" : "Close exam"}
                    </Button>
                  </form>
                )}
                <Link
                  href={`/app/${role}/courses/${courseId}/exams/${exam.id}/results`}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-border px-3 text-sm hover:bg-muted"
                >
                  {isAr ? "النتائج والتصدير" : "Results & export"}
                </Link>
                <form
                  action={deleteExamAction.bind(null, exam.id)}
                  onSubmit={(e) => {
                    if (!window.confirm(isAr ? "حذف الامتحان وكل محاولات الطلاب ونتائجهم نهائيًا؟" : "Permanently delete this exam together with all student attempts and results?")) e.preventDefault();
                  }}
                >
                  <Button type="submit" size="sm" variant="destructive" className="w-full sm:w-auto">
                    {isAr ? "حذف الامتحان" : "Delete exam"}
                  </Button>
                </form>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
