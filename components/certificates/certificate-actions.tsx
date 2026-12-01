"use client";

import { useState } from "react";
import { Download, FileImage, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Exports ONLY the certificate element (not the page chrome) as PDF or PNG, or prints it. */
export function CertificateActions({ isAr, fileBase }: { isAr: boolean; fileBase: string }) {
  const [busy, setBusy] = useState<"pdf" | "png" | null>(null);
  const [failed, setFailed] = useState(false);

  async function render(): Promise<string> {
    const el = document.getElementById("genhex-certificate");
    if (!el) throw new Error("certificate element missing");
    await document.fonts?.ready;
    const { toPng } = await import("html-to-image");
    // ~3300px wide regardless of screen size = crisp A4 landscape at ~280 dpi.
    const pixelRatio = Math.min(4, Math.max(1, 3300 / el.clientWidth));
    return toPng(el, { pixelRatio, cacheBust: true, backgroundColor: "#FFFFFF" });
  }

  async function run(kind: "pdf" | "png") {
    setBusy(kind);
    setFailed(false);
    try {
      const dataUrl = await render();
      if (kind === "png") {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `${fileBase}.png`;
        a.click();
      } else {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
        pdf.addImage(dataUrl, "PNG", 0, 0, 297, 210, undefined, "FAST");
        pdf.save(`${fileBase}.pdf`);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 print:hidden">
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={() => run("pdf")} disabled={busy !== null}>
          <Download className="h-4 w-4" aria-hidden="true" />
          {busy === "pdf" ? (isAr ? "جارٍ التجهيز…" : "Preparing…") : isAr ? "تحميل الشهادة PDF" : "Download PDF"}
        </Button>
        <Button type="button" variant="outline" onClick={() => run("png")} disabled={busy !== null}>
          <FileImage className="h-4 w-4" aria-hidden="true" />
          {isAr ? "تحميل كصورة" : "Download image"}
        </Button>
        <Button type="button" variant="outline" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          {isAr ? "طباعة" : "Print"}
        </Button>
      </div>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {isAr ? "تعذّر تجهيز الملف. جرّب الطباعة ثم «حفظ PDF»." : "Couldn't prepare the file. Try Print, then “Save as PDF”."}
        </p>
      )}
    </div>
  );
}
