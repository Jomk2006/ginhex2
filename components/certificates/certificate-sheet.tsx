import { DesignedCertificateSheet } from "@/components/certificates/designed-certificate-sheet";
import type { CertificateDesign } from "@/lib/certificates/design";

export interface CertificateSheetProps {
  isAr: boolean;
  name: string;
  courseTitle: string;
  dateLabel: string;
  certificateNumber: string;
  score: number | null;
  revoked: boolean;
  verifyUrl: string;
  /** Pre-rendered QR SVG markup (server-generated from verifyUrl). */
  qrSvg: string;
  /** DOM id of the sheet (used by the single-certificate PDF/PNG export). Pass null when many sheets share a page. */
  anchorId?: string | null;
  /** Custom template design. Omit for the classic GENHEX layout. */
  design?: CertificateDesign | null;
}

/** Signer printed on every certificate (script-font name + title; no scanned signature image yet). */
const SIGNER = { name: "Youssef Khairallah", titleEn: "Founder, GENHEX", titleAr: "المؤسس، GENHEX" } as const;

/**
 * The certificate itself: a fixed A4-landscape (297x210) sheet drawn on the GENHEX template
 * artwork (public/brand/certificate-template.webp; the template's ribbon seal was removed
 * and the verification QR sits in its place). All type is sized in container-query units
 * (cqw) and all positions are percentages of the sheet, so the layout is identical at any
 * on-screen width and in PDF/PNG/print.
 *
 * The artwork is 3:2 and is cropped to A4 with object-cover (about 3% off each side).
 * Template coordinates (fractions of the sheet): name line y=0.48, course lines y=0.56 and
 * 0.60, signature/date lines y=0.79 (date line centred at x=0.785), QR/seal centre x=0.50.
 * The signature line is intentionally left empty: it is for a real signature.
 *
 * Palette only: #FFFFFF #343D46 #00B6BF #374049 #313A43.
 */
export function CertificateSheet(p: CertificateSheetProps) {
  if (p.design) return <DesignedCertificateSheet {...p} design={p.design} />;
  const t = {
    title: p.isAr ? "شهادة إتمام" : "Certificate of Completion",
    certifies: p.isAr ? "تشهد منصة GENHEX بأن" : "GENHEX certifies that",
    completed: p.isAr ? "قد أتمّ بنجاح دورة" : "has successfully completed the course",
    score: p.isAr ? "الدرجة النهائية" : "Final score",
    number: p.isAr ? "رقم الشهادة" : "Certificate no.",
    scan: p.isAr ? "امسح للتحقق" : "Scan to verify",
    revoked: p.isAr ? "ملغاة" : "REVOKED",
  };
  const host = new URL(p.verifyUrl).host;
  // One line always: shrink the type with the text length (roughly 0.6em per character).
  const fit = (len: number, avail: number, max: number, min: number, em = 0.6) =>
    `${Math.max(min, Math.min(max, avail / (Math.max(len, 1) * em))).toFixed(2)}cqw`;
  // Names are mixed-case (~0.52em per character), so they can stay larger than the 0.6em estimate allows.
  const nameSize = fit(p.name.length, 68, 3.5, 2.2, 0.52);
  const courseSize = fit(p.courseTitle.length, 70, 2.2, 1.3);
  const anchorId = p.anchorId === undefined ? "genhex-certificate" : (p.anchorId ?? undefined);

  return (
    <div className="[container-type:inline-size] w-full">
      <div
        id={anchorId}
        dir={p.isAr ? "rtl" : "ltr"}
        className="gx-cert-sheet relative aspect-[297/210] w-full overflow-hidden bg-white text-[#313A43]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- fixed template artwork, sized by the sheet for PDF export */}
        <img
          src="/brand/certificate-template.webp"
          alt=""
          className="absolute inset-0 h-full w-full select-none object-cover"
          draggable={false}
        />

        {/* title block (below the template's logo) */}
        <div className="absolute inset-x-[14%] top-[30.4%] flex flex-col items-center text-center">
          <p className="text-[3cqw] font-bold leading-tight text-[#343D46]">{t.title}</p>
        </div>
        <p className="absolute inset-x-[14%] top-[37.4%] text-center text-[1.4cqw] text-[#374049]">{t.certifies}</p>

        {/* holder name: sits on the template's first rule (y=0.48) */}
        <h1
          className="absolute inset-x-[14%] bottom-[52.6%] whitespace-nowrap text-center font-bold leading-tight text-[#343D46]"
          style={{ fontSize: nameSize }}
        >
          <bdi>{p.name}</bdi>
        </h1>

        <p className="absolute inset-x-[14%] top-[49.6%] text-center text-[1.4cqw] text-[#374049]">{t.completed}</p>

        {/* course title: centred between the template's two lighter rules */}
        <h2
          className="absolute inset-x-[12%] top-[58.3%] -translate-y-1/2 whitespace-nowrap text-center font-semibold leading-snug text-[#313A43]"
          style={{ fontSize: courseSize }}
        >
          <bdi>{p.courseTitle}</bdi>
        </h2>
        {p.score != null && (
          <p className="absolute inset-x-[14%] top-[63.8%] text-center text-[1.35cqw] text-[#374049]">
            {t.score}: <bdi dir="ltr" className="font-semibold text-[#343D46]">{p.score}%</bdi>
          </p>
        )}

        {/* date value, centred over the template's DATE rule */}
        <p
          className="absolute bottom-[21.4%] left-[78.46%] w-[22%] -translate-x-1/2 text-center text-[1.7cqw] font-semibold text-[#343D46]"
        >
          <bdi>{p.dateLabel}</bdi>
        </p>

        {/* signer: name above the template's SIGNATURE rule (rule centre x=0.216, y=0.794), title under its label */}
        <p
          dir="ltr"
          className="absolute bottom-[20.9%] left-[21.58%] w-[24%] -translate-x-1/2 whitespace-nowrap text-center text-[3.8cqw] font-normal leading-none text-[#343D46]"
          style={{ fontFamily: '"Mrs Saint Delafield", "Segoe Script", "Brush Script MT", cursive' }}
        >
          {SIGNER.name}
        </p>
        <p className="absolute left-[21.58%] top-[84.4%] w-[24%] -translate-x-1/2 text-center text-[1.1cqw] font-medium text-[#374049]">
          <bdi>{p.isAr ? SIGNER.titleAr : SIGNER.titleEn}</bdi>
        </p>

        {/* QR where the template's seal used to be */}
        <div className="absolute left-1/2 top-[70.6%] flex -translate-x-1/2 flex-col items-center">
          <div
            className="h-[10.4cqw] w-[10.4cqw] border-[0.2cqw] border-[#343D46] bg-white p-[0.6cqw] [&>svg]:h-full [&>svg]:w-full"
            role="img"
            aria-label={t.scan}
            dangerouslySetInnerHTML={{ __html: p.qrSvg }}
          />
          <p className="mt-[0.45cqw] whitespace-nowrap text-[1.05cqw] font-medium text-[#343D46]">{t.scan}</p>
          <p dir="ltr" className="whitespace-nowrap font-mono text-[0.95cqw] font-semibold text-[#343D46]">
            {p.certificateNumber}
          </p>
          <p dir="ltr" className="whitespace-nowrap text-[0.8cqw] text-[#374049]">{host}</p>
        </div>
        <span className="sr-only">
          {t.number}: {p.certificateNumber}
        </span>

        {p.revoked && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <span dir="ltr" className="-rotate-12 border-[0.5cqw] border-[#343D46] px-[3cqw] py-[1cqw] text-[8cqw] font-bold tracking-widest text-[#343D46]">
              {t.revoked}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
