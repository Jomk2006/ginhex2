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
 *
 * Layout: a graphite brand panel on the inline-start side (honeycomb lattice, mark,
 * wordmark, tagline) beside a white content field with a thin double frame. Panel and
 * footer order mirror in RTL; the logo and QR never mirror.
 */
export function CertificateSheet(p: CertificateSheetProps) {
  const t = {
    eyebrow: "CERTIFICATE OF COMPLETION",
    title: p.isAr ? "شهادة إتمام" : "Certificate of Completion",
    certifies: p.isAr ? "تشهد منصة GENHEX بأن" : "GENHEX certifies that",
    completed: p.isAr ? "قد أتمّ بنجاح دورة" : "has successfully completed the course",
    score: p.isAr ? "الدرجة النهائية" : "Final score",
    date: p.isAr ? "تاريخ الإتمام" : "Date of completion",
    number: p.isAr ? "رقم الشهادة" : "Certificate no.",
    scan: p.isAr ? "امسح للتحقق" : "Scan to verify",
    tagline: p.isAr ? "تعلّم. وأثبت مستواك. ابنِ القادم." : "Learn it. Prove it. Build what's next.",
    revoked: p.isAr ? "ملغاة" : "REVOKED",
  };
  const host = new URL(p.verifyUrl).host;
  const longName = p.name.length > 26;
  const longCourse = p.courseTitle.length > 48;

  return (
    <div className="[container-type:inline-size] w-full">
      <div
        id="genhex-certificate"
        dir={p.isAr ? "rtl" : "ltr"}
        className="relative aspect-[297/210] w-full overflow-hidden bg-white text-[#313A43]"
      >
        {/* ── brand panel ── */}
        <div className="absolute inset-y-0 start-0 w-[24cqw] overflow-hidden bg-[#343D46]">
          <svg aria-hidden="true" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
            <defs>
              <pattern id="gx-cert-hex" width="6.928" height="12" patternUnits="userSpaceOnUse" patternTransform="scale(1.9)">
                <g fill="none" stroke="#00B6BF" strokeOpacity="0.2" strokeWidth="0.18">
                  {[
                    [0, 0],
                    [6.928, 0],
                    [3.464, 6],
                    [0, 12],
                    [6.928, 12],
                  ].map(([cx, cy]) => (
                    <polygon
                      key={`${cx}-${cy}`}
                      points={`${cx},${cy - 4} ${cx + 3.464},${cy - 2} ${cx + 3.464},${cy + 2} ${cx},${cy + 4} ${cx - 3.464},${cy + 2} ${cx - 3.464},${cy - 2}`}
                    />
                  ))}
                </g>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#gx-cert-hex)" />
          </svg>
          {/* cyan edge rule */}
          <div className="absolute inset-y-0 end-0 w-[0.45cqw] bg-[#00B6BF]" />

          <div dir="ltr" className="relative flex h-full flex-col items-center px-[2cqw] pb-[3.4cqw] pt-[5.2cqw] text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- fixed brand asset sized in container units for PDF export */}
            <img src="/brand/genhex-icon-dark.png" alt="" className="h-[10cqw] w-auto" />
            <span className="brand-wordmark mt-[1.6cqw] text-[3.4cqw] font-bold text-white" aria-label="GENHEX" role="img">
              GEN<span className="text-[#00B6BF]">HEX</span>
            </span>
            <span className="mt-[1.1cqw] h-[0.2cqw] w-[4cqw] bg-[#00B6BF]" />
            <p
              dir={p.isAr ? "rtl" : "ltr"}
              className="mt-auto max-w-[17cqw] text-[1.15cqw] font-medium leading-relaxed text-white [text-wrap:balance]"
            >
              {t.tagline}
            </p>
          </div>
        </div>

        {/* ── content field with thin double frame ── */}
        <div className="absolute inset-y-[2.2cqw] end-[2.2cqw] start-[26.2cqw] border border-[#343D46]" />
        <div className="absolute inset-y-[3cqw] end-[3cqw] start-[27cqw] border-[0.3cqw] border-[#00B6BF]" />

        <div className="absolute inset-y-[5cqw] end-[6cqw] start-[30cqw] flex flex-col items-center text-center">
          <p dir="ltr" className="text-[1.05cqw] font-semibold tracking-[0.42em] text-[#00B6BF]">
            {t.eyebrow}
          </p>
          <p className="mt-[0.9cqw] text-[3.4cqw] font-bold leading-tight text-[#343D46]">{t.title}</p>

          {/* divider with centred hexagon */}
          <div className="mt-[1.3cqw] flex w-[16cqw] items-center gap-[1cqw]" aria-hidden="true">
            <span className="h-px flex-1 bg-[#343D46]/40" />
            <svg viewBox="0 0 24 28" className="h-[1.7cqw] w-[1.5cqw]">
              <polygon points="12,1 23,7.5 23,20.5 12,27 1,20.5 1,7.5" fill="#00B6BF" />
            </svg>
            <span className="h-px flex-1 bg-[#343D46]/40" />
          </div>

          <div className="flex w-full flex-1 flex-col items-center justify-center">
          <p className="text-[1.45cqw] text-[#374049]">{t.certifies}</p>
          <h1
            className={`mt-[0.9cqw] max-w-full border-b-[0.2cqw] border-[#00B6BF] px-[2.5cqw] pb-[0.8cqw] font-bold leading-tight text-[#343D46] ${
              longName ? "text-[3.3cqw]" : "text-[4.3cqw]"
            }`}
          >
            <bdi>{p.name}</bdi>
          </h1>

          <p className="mt-[1.8cqw] text-[1.45cqw] text-[#374049]">{t.completed}</p>
          <h2
            className={`mt-[0.6cqw] max-w-[92%] font-semibold leading-snug text-[#313A43] ${
              longCourse ? "text-[2cqw]" : "text-[2.5cqw]"
            }`}
          >
            <bdi>{p.courseTitle}</bdi>
          </h2>
          {p.score != null && (
            <p className="mt-[0.7cqw] text-[1.35cqw] text-[#374049]">
              {t.score}: <span className="font-semibold text-[#343D46]">{p.score}%</span>
            </p>
          )}

          </div>

          {/* footer row: date | QR | number */}
          <div className="mt-auto grid w-full grid-cols-[1fr_auto_1fr] items-end gap-[2cqw]">
            <div className="text-start">
              <p className="text-[1.1cqw] text-[#374049]">{t.date}</p>
              <p className="mt-[0.25cqw] flex h-[3.2cqw] items-center border-t border-[#343D46]/40 pt-[0.4cqw] text-[1.55cqw] font-semibold text-[#343D46]">
                {p.dateLabel}
              </p>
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
              <p className="mt-[0.25cqw] flex h-[3.2cqw] items-center justify-end border-t border-[#343D46]/40 pt-[0.4cqw] whitespace-nowrap font-mono text-[1.3cqw] font-semibold text-[#343D46]">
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
