import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCertificateOverview } from "@/lib/data/certificates";
import { issueCertificateAction, revokeCertificateAction } from "@/actions/certificates";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { getCertificateTemplates, sampleQrSvg } from "@/lib/data/certificate-templates";
import { BulkCertificates } from "@/components/certificates/bulk-certificates";
import { BatchDeleteButton } from "@/components/certificates/batch-delete-button";

export default async function AdminCertificatesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isAr = locale === "ar";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/sign-in`);
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (!profile || profile.role !== "admin") redirect(profile ? `/${locale}/app/${profile.role}` : `/${locale}/sign-in`);

  const rows = await getCertificateOverview().catch((e) => {
    console.error("AdminCertificatesPage failed", e);
    return null;
  });

  const templates = await getCertificateTemplates().catch((e) => {
    console.error("AdminCertificatesPage templates failed", e);
    return [];
  });
  const qrSvg = await sampleQrSvg();

  const { data: batches } = await supabase
    .from("certificate_batches")
    .select("id, label, certificate_count, created_at")
    .order("created_at", { ascending: false })
    .limit(10);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={isAr ? "الشهادات" : "Certificates"}
        actions={
          <Button asChild variant="outline">
            <Link href="/app/admin/certificates/templates">{isAr ? "قوالب الشهادات" : "Certificate templates"}</Link>
          </Button>
        }
        description={
          isAr
            ? "الأهلية: كل الدروس مكتملة، وتجاوز امتحان معتمد إذا كان مطلوبًا للدورة. الإصدار قرار الأدمن."
            : "Eligible = every lesson complete and, if the course requires one, a passed certifying exam. Issuing is your decision."
        }
      />

      <BulkCertificates templates={templates} qrSvg={qrSvg} />

      {batches && batches.length > 0 && (
        <section aria-labelledby="gx-batches" className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <h2 id="gx-batches" className="text-sm font-semibold">{isAr ? "آخر الدفعات" : "Recent batches"}</h2>
          <ul className="mt-2 flex flex-col divide-y divide-border text-sm">
            {batches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <bdi className="font-medium">{b.label}</bdi>{" "}
                  <span className="text-xs text-muted-foreground">
                    {isAr ? `${b.certificate_count} شهادة` : `${b.certificate_count} certificates`} ·{" "}
                    {new Date(b.created_at).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { dateStyle: "medium" })}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-3">
                  <a href={`/${locale}/print/certificates/${b.id}`} className="gx-link">{isAr ? "فتح للطباعة" : "Open to print"}</a>
                  <BatchDeleteButton id={b.id} label={b.label} count={b.certificate_count} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {rows === null && <p role="alert" className="text-destructive">{isAr ? "تعذّر تحميل البيانات. حدّث الصفحة وحاول مرة أخرى." : "We couldn't load this data. Refresh to try again."}</p>}
      {rows?.length === 0 && <EmptyState compact title={isAr ? "لا يوجد طلاب مسجّلون بعد." : "No enrolled students yet."} />}

      <ul className="gx-stagger flex flex-col gap-2">
        {rows?.map((r) => (
          <li key={`${r.studentId}:${r.courseId}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 text-sm shadow-xs transition-colors hover:bg-[var(--row-hover)]">
            <div>
              <p className="font-medium">{r.studentName} <span className="text-xs text-muted-foreground">{r.genhexId}</span></p>
              <p className="text-xs text-muted-foreground">{isAr ? r.courseTitleAr : r.courseTitleEn}</p>
            </div>
            <div className="flex items-center gap-3">
              {r.active ? (
                <>
                  <Badge>{isAr ? "صادرة" : "Issued"}</Badge>
                  <Link href={`/verify/${r.active.slug}`} className="gx-link">{r.active.number}</Link>
                  <form action={revokeCertificateAction.bind(null, r.active.id)}>
                    <Button type="submit" size="sm" variant="outline">{isAr ? "إلغاء" : "Revoke"}</Button>
                  </form>
                </>
              ) : r.eligible ? (
                <form action={issueCertificateAction.bind(null, r.studentId, r.courseId)}>
                  <Button type="submit" size="sm">{isAr ? "إصدار الشهادة" : "Issue certificate"}</Button>
                </form>
              ) : (
                <span className="text-xs text-muted-foreground">{isAr ? "غير مؤهّل بعد" : "Not eligible yet"}</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
