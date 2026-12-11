"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { FileSpreadsheet, Loader2, Printer, TriangleAlert, Upload } from "lucide-react";
import { issueCertificateBatchAction, previewCertificateBatchAction } from "@/actions/certificate-batches";
import type { BatchRow } from "@/lib/import/certificate-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { sampleSheetProps } from "@/lib/certificates/sample";
import type { CertificateDesign } from "@/lib/certificates/design";
import { Link } from "@/i18n/navigation";

export interface TemplateChoice {
  id: string;
  name: string;
  isDefault: boolean;
  design: CertificateDesign | null;
}

const ROW_ERRORS = {
  nameMissing: { ar: "الاسم ناقص", en: "Name missing" },
  nameTooLong: { ar: "الاسم طويل جدًا", en: "Name too long" },
  courseMissing: { ar: "اسم الدورة ناقص", en: "Course missing" },
  courseTooLong: { ar: "اسم الدورة طويل جدًا", en: "Course too long" },
  scoreInvalid: { ar: "الدرجة غير صحيحة (0–100)", en: "Invalid score (0–100)" },
  dateInvalid: { ar: "التاريخ غير صحيح", en: "Invalid date" },
} as const;

const ACTION_ERRORS = {
  signInRequired: { ar: "سجّل الدخول أولًا.", en: "Please sign in first." },
  notAdmin: { ar: "هذه الصفحة للأدمن فقط.", en: "Admins only." },
  fileMissing: { ar: "اختر ملف Excel أو CSV أولًا.", en: "Choose an Excel or CSV file first." },
  fileTooLarge: { ar: "الملف أكبر من 5 ميجابايت.", en: "The file is larger than 5 MB." },
  tooManyRows: { ar: "الحد الأقصى 500 شهادة في المرة الواحدة.", en: "Maximum 500 certificates per batch." },
  noRows: { ar: "الملف لا يحتوي على صفوف.", en: "The file has no rows." },
  parseFailed: { ar: "تعذّرت قراءة الملف. استخدم .xlsx أو .csv.", en: "Couldn't read the file. Use .xlsx or .csv." },
  dateInvalid: { ar: "التاريخ الافتراضي غير صحيح.", en: "The default date is invalid." },
  invalidRows: { ar: "في صفوف فيها أخطاء. صحّح الملف وارفعه تاني.", en: "Some rows have errors. Fix the sheet and upload it again." },
  labelMissing: { ar: "اكتب اسمًا للدفعة.", en: "Enter a name for the batch." },
  generic: { ar: "حصل خطأ ولم تُصدر الشهادات. حاول مرة أخرى.", en: "Something went wrong and no certificates were issued. Try again." },
} as const;

export function BulkCertificates({ templates, qrSvg }: { templates: TemplateChoice[]; qrSvg: string }) {
  const isAr = useLocale() === "ar";
  const [templateId, setTemplateId] = useState<string>(templates.find((t) => t.isDefault)?.id ?? templates[0]?.id ?? "");
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<BatchRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [issuing, startIssue] = useTransition();

  const errorRows = rows?.filter((r) => r.errors.length > 0).length ?? 0;
  const L = (o: { ar: string; en: string }) => (isAr ? o.ar : o.en);

  function readSheet(formData: FormData) {
    setError(null);
    setRows(null);
    const file = formData.get("file");
    setFileName(file instanceof File ? file.name : "");
    startTransition(async () => {
      const res = await previewCertificateBatchAction(formData);
      if (res.error) setError(L(ACTION_ERRORS[res.error]));
      else setRows(res.rows ?? null);
    });
  }

  function issue() {
    if (!rows) return;
    setError(null);
    const batchLabel = label.trim() || fileName.replace(/\.[^.]+$/, "") || "Batch";
    startIssue(async () => {
      const res = await issueCertificateBatchAction(batchLabel, rows, templateId || null);
      if (res.error) setError(L(ACTION_ERRORS[res.error]));
      else if (res.batchId) router.push(`/${isAr ? "ar" : "en"}/print/certificates/${res.batchId}`);
    });
  }

  return (
    <section aria-labelledby="gx-bulk" className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="gx-bulk" className="flex items-center gap-2 text-base font-semibold">
            <FileSpreadsheet className="h-5 w-5 text-primary" aria-hidden="true" />
            {isAr ? "إصدار شهادات من ملف Excel" : "Issue certificates from an Excel sheet"}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {isAr
              ? "ارفع ملفًا فيه الأسماء والدرجات، واكتب اسم الدورة والتاريخ، وهنطلّعلك كل الشهادات جاهزة للطباعة، وكل شهادة عليها QR للتحقق منها."
              : "Upload a sheet of names and scores, enter the course and date, and every certificate is produced ready to print, each with its own verification QR."}
          </p>
        </div>
        <a href="/certificates-sample.xlsx" download className="gx-link text-sm">
          {isAr ? "حمّل ملف مثال" : "Download a sample sheet"}
        </a>
      </div>

      <p className="mt-3 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
        {isAr
          ? "الأعمدة (بالعربي أو الإنجليزي): الاسم (أو الاسم بالعربي + Name English)، الدرجة، وبشكل اختياري: الدورة، التاريخ. لو الاسم بلغة واحدة بيظهر في الشهادتين."
          : "Columns (Arabic or English headers): Name (or Arabic name + English name), Score, and optionally Course and Date. A name in only one language is used on both versions."}
      </p>

      {templates.length > 0 && (
        <fieldset className="mt-4">
          <legend className="mb-2 flex w-full flex-wrap items-center justify-between gap-2 text-sm font-medium">
            <span>{isAr ? "اختار شكل الشهادة" : "Choose the certificate design"}</span>
            <Link href="/app/admin/certificates/templates" className="gx-link text-xs font-normal">
              {isAr ? "إدارة القوالب ورفع تيمبلت جديد" : "Manage templates & upload a new one"}
            </Link>
          </legend>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {templates.map((t) => (
              <label
                key={t.id}
                className={`flex cursor-pointer flex-col gap-2 rounded-lg border p-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${templateId === t.id ? "border-primary bg-accent" : "border-border bg-background hover:bg-muted"}`}
              >
                <input type="radio" name="template" value={t.id} checked={templateId === t.id} onChange={() => setTemplateId(t.id)} className="sr-only" />
                <span className="overflow-hidden rounded-md border border-border">
                  <CertificateSheet {...sampleSheetProps(isAr, qrSvg)} design={t.design} />
                </span>
                <span className="flex items-center justify-between gap-2">
                  <bdi className="truncate font-medium">{t.name}</bdi>
                  {t.isDefault && <span className="shrink-0 text-xs text-muted-foreground">{isAr ? "الافتراضي" : "Default"}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <form action={readSheet} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">{isAr ? "ملف Excel أو CSV" : "Excel or CSV file"}</span>
          <input
            ref={fileRef}
            type="file"
            name="file"
            required
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="block w-full cursor-pointer rounded-md border border-border bg-background text-sm file:me-3 file:cursor-pointer file:border-0 file:bg-primary file:px-4 file:py-2.5 file:font-semibold file:text-primary-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{isAr ? "اسم الدورة بالعربي" : "Course name (Arabic)"}</span>
          <Input name="courseAr" maxLength={200} dir="rtl" placeholder={isAr ? "مثال: أساسيات بايثون" : "e.g. أساسيات بايثون"} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{isAr ? "اسم الدورة بالإنجليزي" : "Course name (English)"}</span>
          <Input name="courseEn" maxLength={200} dir="ltr" placeholder="e.g. Python Basics" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{isAr ? "تاريخ الإتمام" : "Completion date"}</span>
          <Input name="issuedOn" type="date" dir="ltr" />
          <span className="text-xs text-muted-foreground">{isAr ? "لو تركته فاضي = تاريخ اليوم" : "Leave empty for today's date"}</span>
        </label>
        <div className="flex items-end">
          <Button type="submit" disabled={pending || issuing}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
            {isAr ? "اقرأ الملف وراجع" : "Read sheet & review"}
          </Button>
        </div>
      </form>

      {error && (
        <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      {rows && (
        <div className="mt-5">
          <p className="text-sm font-medium" role="status">
            {isAr
              ? `${rows.length} صف في الملف${errorRows ? ` — منهم ${errorRows} فيهم أخطاء` : " — كله سليم"}`
              : `${rows.length} rows in the file${errorRows ? ` — ${errorRows} with errors` : " — all valid"}`}
          </p>
          <div className="mt-2 max-h-96 overflow-auto rounded-lg border border-border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-start">#</th>
                  <th className="px-3 py-2 text-start">{isAr ? "الاسم (عربي)" : "Name (AR)"}</th>
                  <th className="px-3 py-2 text-start">{isAr ? "الاسم (إنجليزي)" : "Name (EN)"}</th>
                  <th className="px-3 py-2 text-start">{isAr ? "الدورة" : "Course"}</th>
                  <th className="px-3 py-2 text-start">{isAr ? "الدرجة" : "Score"}</th>
                  <th className="px-3 py-2 text-start">{isAr ? "التاريخ" : "Date"}</th>
                  <th className="px-3 py-2 text-start">{isAr ? "الحالة" : "Status"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.line} className="border-t border-border align-top">
                    <td className="px-3 py-2 text-muted-foreground">{r.line}</td>
                    <td className="px-3 py-2"><bdi>{r.nameAr}</bdi></td>
                    <td className="px-3 py-2"><bdi>{r.nameEn}</bdi></td>
                    <td className="px-3 py-2"><bdi>{isAr ? r.courseAr : r.courseEn}</bdi></td>
                    <td className="px-3 py-2">{r.score == null ? "—" : `${r.score}%`}</td>
                    <td className="px-3 py-2" dir="ltr">{r.issuedOn || "—"}</td>
                    <td className="px-3 py-2">
                      {r.errors.length === 0 ? (
                        <span className="text-xs text-muted-foreground">{isAr ? "سليم" : "OK"}</span>
                      ) : (
                        <span className="text-xs font-medium text-destructive">
                          {r.errors.map((e) => L(ROW_ERRORS[e as keyof typeof ROW_ERRORS] ?? { ar: e, en: e })).join(isAr ? "، " : ", ")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm">
              <span className="font-medium">{isAr ? "اسم الدفعة (للأرشيف)" : "Batch name (for your archive)"}</span>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={200} placeholder={fileName.replace(/\.[^.]+$/, "")} />
            </label>
            <Button type="button" onClick={issue} disabled={issuing || errorRows > 0 || rows.length === 0}>
              {issuing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Printer className="h-4 w-4" aria-hidden="true" />}
              {isAr ? `إصدار ${rows.length} شهادة وفتح صفحة الطباعة` : `Issue ${rows.length} certificates and open print view`}
            </Button>
          </div>
          {errorRows > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {isAr ? "صحّح الصفوف اللي فيها أخطاء في الملف وارفعه تاني. الإصدار بيتم كله أو مبيتمش." : "Fix the flagged rows in the sheet and upload it again. A batch is issued entirely or not at all."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
