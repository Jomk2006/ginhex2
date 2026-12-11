import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { parseDesign, type CertificateDesign } from "@/lib/certificates/design";

export interface TemplateRow {
  id: string;
  name: string;
  isDefault: boolean;
  /** null = the classic built-in layout (not editable). */
  design: CertificateDesign | null;
}

export async function getCertificateTemplates(): Promise<TemplateRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("certificate_templates")
    .select("id, name, design_config, is_default")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((t) => ({ id: t.id, name: t.name, isDefault: t.is_default, design: parseDesign(t.design_config) }));
}

/** One QR (dark on white) reused by every preview sheet. */
export function sampleQrSvg(): Promise<string> {
  return QRCode.toString("https://ginhex2.vercel.app/verify/sample", {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 0,
    color: { dark: "#313A43", light: "#FFFFFF" },
  });
}
