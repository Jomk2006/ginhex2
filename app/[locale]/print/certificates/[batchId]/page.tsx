import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import QRCode from "qrcode";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { localizedUrl } from "@/lib/seo";
import { Link } from "@/i18n/navigation";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { parseDesign } from "@/lib/certificates/design";
import { CertificateBodyClass } from "@/components/certificates/certificate-body-class";
import { PrintButton } from "@/components/certificates/print-button";

export const metadata: Metadata = { robots: { index: false, follow: false }, title: "Print certificates" };
export const dynamic = "force-dynamic";

/** Admin-only: every certificate of one batch, one A4 landscape page each, ready for Print / Save as PDF. */
export default async function PrintBatchPage({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = await params;
  const locale = await getLocale();
  const isAr = locale === "ar";
  if (!z.uuid().safeParse(batchId).success) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/sign-in`);
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") redirect(profile ? `/${locale}/app/${profile.role}` : `/${locale}/sign-in`);

  const { data: batch } = await supabase.from("certificate_batches").select("id, label, certificate_count").eq("id", batchId).maybeSingle();
  if (!batch) notFound();
  const { data: certs, error } = await supabase
    .from("certificates")
    .select("id, template_id, certificate_number, verification_slug, holder_name_en, holder_name_ar, course_title_en, course_title_ar, final_score_percent, issued_at, status")
    .eq("batch_id", batchId)
    .order("created_at", { ascending: true })
    .order("certificate_number", { ascending: true });
  if (error || !certs) {
    console.error("PrintBatchPage failed", error?.code);
    notFound();
  }

  const { data: templates } = await supabase.from("certificate_templates").select("id, design_config");
  const designs = new Map((templates ?? []).map((t) => [t.id, parseDesign(t.design_config)]));

  const sheets = await Promise.all(
    certs.map(async (c) => {
      const verifyUrl = localizedUrl(locale, `/verify/${c.verification_slug}`);
      const qrSvg = await QRCode.toString(verifyUrl, {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 0,
        color: { dark: "#313A43", light: "#FFFFFF" },
      });
      return { c, verifyUrl, qrSvg };
    })
  );

  return (
    <div className="gx-batch min-h-screen bg-[#e9edf0] px-4 py-6 print:bg-white print:p-0">
      <CertificateBodyClass />
      <div className="gx-cert-chrome mx-auto mb-6 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm">
        <div className="min-w-0">
          <p className="font-semibold">{batch.label}</p>
          <p className="text-muted-foreground">
            {isAr
              ? `${batch.certificate_count} شهادة. اضغط «طباعة / حفظ PDF»، واختر الطابعة أو «Save as PDF»، واجعل الهوامش «None» والحجم A4 بالعرض.`
              : `${batch.certificate_count} certificates. Click “Print / Save as PDF”, then choose your printer or “Save as PDF”, margins “None”, A4 landscape.`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/app/admin/certificates" className="gx-link">
            {isAr ? "رجوع للشهادات" : "Back to certificates"}
          </Link>
          <PrintButton label={isAr ? "طباعة / حفظ PDF" : "Print / Save as PDF"} />
        </div>
      </div>

      <div className="gx-cert-wrap mx-auto max-w-5xl">
        {sheets.map(({ c, verifyUrl, qrSvg }) => (
          <div key={c.id} className="gx-batch-sheet mb-6 overflow-hidden rounded-lg shadow-lg print:mb-0 print:rounded-none print:shadow-none">
            <CertificateSheet
              anchorId={null}
              isAr={isAr}
              name={(isAr ? c.holder_name_ar : c.holder_name_en) ?? ""}
              courseTitle={(isAr ? c.course_title_ar : c.course_title_en) ?? ""}
              dateLabel={new Date(c.issued_at).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { dateStyle: "long" })}
              certificateNumber={c.certificate_number}
              score={c.final_score_percent}
              revoked={c.status === "revoked"}
              design={designs.get(c.template_id) ?? null}
              verifyUrl={verifyUrl}
              qrSvg={qrSvg}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
