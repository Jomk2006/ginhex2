import type { CertificateSheetProps } from "@/components/certificates/certificate-sheet";

/** Placeholder data used to preview a template (editor, template list, template picker). */
export function sampleSheetProps(isAr: boolean, qrSvg: string): Omit<CertificateSheetProps, "design"> {
  return {
    isAr,
    name: isAr ? "أحمد محمد علي" : "Ahmed Mohamed Ali",
    courseTitle: isAr ? "دورة بايثون" : "Python Course",
    dateLabel: isAr ? "١٠ ديسمبر ٢٠٢٦" : "10 December 2026",
    certificateNumber: "GEN-2026-AB12CD34",
    score: 95,
    revoked: false,
    verifyUrl: "https://ginhex2.vercel.app/verify/sample",
    qrSvg,
    anchorId: null,
  };
}
