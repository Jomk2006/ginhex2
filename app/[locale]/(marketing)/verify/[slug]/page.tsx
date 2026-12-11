import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { BadgeCheck, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import QRCode from "qrcode";
import { localizedUrl } from "@/lib/seo";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { CertificateActions } from "@/components/certificates/certificate-actions";
import { parseDesign } from "@/lib/certificates/design";
import { CertificateBodyClass } from "@/components/certificates/certificate-body-class";

export const metadata = { robots: { index: false, follow: false } };

/** Public: shows (and verifies) a certificate by its unguessable slug. Doubles as the printable certificate. */
export default async function VerifyCertificatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getLocale();
  const isAr = locale === "ar";

  const supabase = await createClient();
  const { data } = await supabase.rpc("verify_certificate", { p_slug: slug });
  const cert = Array.isArray(data) ? data[0] : null;

  // Unknown slug: real 404 (status 404 + noindex) rather than a 200 "not found" body.
  if (!cert) notFound();

  const { data: designRaw } = await supabase.rpc("certificate_design_for_slug", { p_slug: slug });
  const design = parseDesign(designRaw);
  const revoked = cert.status === "revoked";
  const date = new Date(cert.issued_at).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { dateStyle: "long" });

  const name = isAr ? cert.student_name_ar : cert.student_name_en;
  const courseName = isAr ? cert.course_title_ar : cert.course_title_en;
  // The QR opens THIS page (same locale), which states who completed what, when, and the certificate code.
  const verifyUrl = localizedUrl(locale, `/verify/${slug}`);
  const qrSvg = await QRCode.toString(verifyUrl, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 0,
    color: { dark: "#313A43", light: "#FFFFFF" },
  });

  return (
    <div className="gx-wash">
    <div className="gx-cert-wrap mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <Card variant="glass" className="gx-cert-chrome gx-enter mb-6 flex items-center gap-4 p-5" role="status">
        <span
          aria-hidden="true"
          className={`gx-hex-in flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
            revoked
              ? "bg-destructive/10 text-destructive ring-1 ring-destructive/30"
              : "bg-primary text-primary-foreground shadow-[0_0_0_6px_var(--glow)]"
          }`}
        >
          {revoked ? <ShieldAlert className="h-6 w-6" /> : <BadgeCheck className="h-6 w-6" />}
        </span>
        <div className="min-w-0">
          <p className="text-base font-semibold">
            {revoked
              ? isAr ? "هذه الشهادة أُلغيت" : "Certificate revoked"
              : isAr ? "تم التحقق من الشهادة" : "Certificate verified"}
          </p>
          <p className="text-sm text-muted-foreground">
            {revoked
              ? isAr ? "هذه الشهادة أُلغيت ولم تعد صالحة." : "This certificate has been revoked and is no longer valid."
              : isAr
                ? `تم التحقق: ${name} أتمّ دورة «${courseName}» بتاريخ ${date}. كود الشهادة: ${cert.certificate_number}`
                : `Verified: ${name} completed “${courseName}” on ${date}. Certificate code: ${cert.certificate_number}`}
          </p>
        </div>
      </Card>

      <CertificateBodyClass />
      <div className="gx-enter [animation-delay:120ms] overflow-hidden rounded-xl border border-border shadow-lg print:rounded-none print:border-0 print:shadow-none">
        <CertificateSheet
          isAr={isAr}
          name={name}
          courseTitle={isAr ? cert.course_title_ar : cert.course_title_en}
          dateLabel={date}
          certificateNumber={cert.certificate_number}
          score={cert.final_score_percent}
          revoked={revoked}
          design={design}
          verifyUrl={verifyUrl}
          qrSvg={qrSvg}
        />
      </div>

      <div className="gx-cert-chrome mt-6">
        <CertificateActions isAr={isAr} fileBase={`GENHEX-${cert.certificate_number}`} />
      </div>
    </div>
    </div>
  );
}
