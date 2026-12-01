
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
}

/**
 * The certificate itself: a fixed A4-landscape (297x210) sheet. All type is sized in
 * container-query units (cqw), so the layout is identical at any on-screen width and
 * when exported to PDF/PNG. Palette only: #FFFFFF #343D46 #00B6BF #374049 #313A43.
 */
export function CertificateSheet(p: CertificateSheetProps) {
  const t = {
    title: p.isAr ? "شهادة إتمام" : "Certificate of Completion",
    subtitle: p.isAr ? "CERTIFICATE OF COMPLETION" : "شهادة إتمام",
    certifies: p.isAr ? "تشهد منصة GENHEX بأن" : "GENHEX certifies that",
    completed: p.isAr ? "قد أتمّ بنجاح دورة" : "has successfully completed the course",
    score: p.isAr ? "الدرجة النهائية" : "Final score",
    date: p.isAr ? "تاريخ الإتمام" : "Date of completion",
    number: p.isAr ? "رقم الشهادة" : "Certificate no.",
    scan: p.isAr ? "امسح للتحقق" : "Scan to verify",
    revoked: p.isAr ? "ملغاة" : "REVOKED",
  };
  const host = p.verifyUrl.replace(/^https?:\/\//, "");

  return (
    <div className="[container-type:inline-size] w-full">
      <div
        id="genhex-certificate"
        dir={p.isAr ? "rtl" : "ltr"}
        className="relative aspect-[297/210] w-full overflow-hidden bg-white text-[#313A43]"
      >
        {/* frames */}
        <div className="absolute inset-[1.8cqw] border border-[#343D46]" />
        <div className="absolute inset-[2.5cqw] border-[0.35cqw] border-[#00B6BF]" />

        {/* corner hexagons */}
        {[
          "left-[1.2cqw] top-[1.2cqw]",
          "right-[1.2cqw] top-[1.2cqw]",
          "bottom-[1.2cqw] left-[1.2cqw]",
          "bottom-[1.2cqw] right-[1.2cqw]",
        ].map((pos) => (
          <svg key={pos} viewBox="0 0 24 28" aria-hidden="true" className={`absolute h-[3cqw] w-[2.6cqw] ${pos}`}>
            <polygon points="12,1 23,7.5 23,20.5 12,27 1,20.5 1,7.5" fill="#FFFFFF" stroke="#00B6BF" strokeWidth="2.5" />
            <polygon points="12,8 17.5,11.3 17.5,16.7 12,20 6.5,16.7 6.5,11.3" fill="#343D46" />
          </svg>
        ))}

        <div className="absolute inset-x-[7cqw] inset-y-[4.6cqw] flex flex-col items-center text-center">
          <div dir="ltr" className="flex items-center gap-[1cqw]" aria-label="GENHEX" role="img">
            {/* eslint-disable-next-line @next/next/no-img-element -- fixed brand asset sized in container units for PDF export */}
            <img src="/brand/genhex-icon.png" alt="" className="h-[5.2cqw] w-auto" />
            <span className="brand-wordmark text-[3.4cqw] font-bold text-[#343D46]">
              GEN<span className="text-[#00B6BF]">HEX</span>
            </span>
          </div>

          <p className="mt-[1.2cqw] text-[3.1cqw] font-bold leading-tight text-[#343D46]">{t.title}</p>
          <p dir="ltr" className="mt-[0.4cqw] text-[1.15cqw] font-medium tracking-[0.35em] text-[#00B6BF]">
            {t.subtitle}
          </p>

          <p className="mt-[1.8cqw] text-[1.5cqw] text-[#374049]">{t.certifies}</p>
          <h1 className="mt-[0.8cqw] max-w-full border-b-[0.2cqw] border-[#00B6BF] px-[3cqw] pb-[0.8cqw] text-[4.2cqw] font-bold leading-tight text-[#343D46]">
            <bdi>{p.name}</bdi>
          </h1>

          <p className="mt-[1.8cqw] text-[1.5cqw] text-[#374049]">{t.completed}</p>
          <h2 className="mt-[0.5cqw] max-w-[80%] text-[2.5cqw] font-semibold leading-snug text-[#313A43]">
            <bdi>{p.courseTitle}</bdi>
          </h2>
          {p.score != null && (
            <p className="mt-[0.8cqw] text-[1.4cqw] text-[#374049]">
              {t.score}: <span className="font-semibold text-[#343D46]">{p.score}%</span>
            </p>
          )}

          {/* footer row: details | QR | number */}
          <div className="mt-auto grid w-full grid-cols-3 items-end gap-[2cqw]">
            <div className="text-start">
              <p className="text-[1.1cqw] text-[#374049]">{t.date}</p>
              <p className="mt-[0.2cqw] text-[1.6cqw] font-semibold text-[#343D46]">{p.dateLabel}</p>
            </div>

            <div className="flex flex-col items-center">
              <div
                className="h-[9.5cqw] w-[9.5cqw] border-[0.2cqw] border-[#343D46] bg-white p-[0.7cqw] [&>svg]:h-full [&>svg]:w-full"
                role="img"
                aria-label={t.scan}
                dangerouslySetInnerHTML={{ __html: p.qrSvg }}
              />
              <p className="mt-[0.5cqw] text-[1.05cqw] font-medium text-[#343D46]">{t.scan}</p>
              <p dir="ltr" className="text-[0.85cqw] text-[#374049]">{host}</p>
            </div>

            <div className="text-end">
              <p className="text-[1.1cqw] text-[#374049]">{t.number}</p>
              <p className="mt-[0.2cqw] font-mono text-[1.6cqw] font-semibold text-[#343D46]">
                <bdi dir="ltr">{p.certificateNumber}</bdi>
              </p>
            </div>
          </div>
        </div>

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
