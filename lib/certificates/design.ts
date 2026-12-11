import { z } from "zod";
import { LIBRARY_FONTS } from "@/lib/labs/fonts";

/**
 * Data-driven certificate design (stored in certificate_templates.design_config).
 * Every value that reaches CSS is validated here: colours are #RRGGBB, fonts come from an
 * allowlist (never a raw string), numbers are clamped, and the artwork URL must be one of
 * our own files. A design that fails validation is ignored and the classic layout is used.
 */

export const TEXT_FIELD_KEYS = [
  "title",
  "certifies",
  "name",
  "completed",
  "course",
  "subtitle",
  "score",
  "date",
  "number",
  "signerName",
  "signerTitle",
  "scanLabel",
] as const;
export type TextFieldKey = (typeof TEXT_FIELD_KEYS)[number];
export type FieldKey = TextFieldKey | "qr";

/** Fields whose text is fixed by the template (the rest come from the certificate itself). */
export const STATIC_TEXT_FIELDS: TextFieldKey[] = ["title", "certifies", "completed", "subtitle", "signerName", "signerTitle", "scanLabel"];

export interface FontOption {
  key: string;
  label: string;
  /** CSS font-family list; always ends with a generic family and an Arabic-capable fallback. */
  css: string;
  weights: number[];
  /** Average glyph width in em (used to fit text into its box before it is measured). */
  width?: number;
  /** Family name when it must be fetched from Google Fonts (self-hosted ones are in globals.css). */
  google?: string;
}

const ARABIC_FALLBACK = '"Amiri", ';

const SELF_HOSTED: FontOption[] = [
  { key: "cinzel", label: "Cinzel", css: `"Cinzel", ${ARABIC_FALLBACK}serif`, weights: [400, 700], width: 0.8 },
  { key: "amiri", label: "Amiri (عربي)", css: `"Amiri", serif`, weights: [400, 700], width: 0.5 },
  { key: "signature", label: "Mrs Saint Delafield (signature)", css: `"Mrs Saint Delafield", "Segoe Script", "Brush Script MT", cursive`, weights: [400] },
];

const slug = (family: string) => family.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const SELF_KEYS = new Set(SELF_HOSTED.map((f) => f.key));
const GOOGLE_FONTS: FontOption[] = LIBRARY_FONTS.filter((f) => !SELF_KEYS.has(slug(f.family))).map((f) => ({
  key: slug(f.family),
  label: f.arabic ? `${f.family} (عربي)` : f.family,
  css: f.arabic ? `"${f.family}", ${f.generic}` : `"${f.family}", ${ARABIC_FALLBACK}${f.generic}`,
  weights: f.weights,
  google: f.family,
}));

export const FONT_OPTIONS: FontOption[] = [...SELF_HOSTED, ...GOOGLE_FONTS];
const FONT_KEYS = FONT_OPTIONS.map((f) => f.key);
export const fontByKey = (key: string): FontOption => FONT_OPTIONS.find((f) => f.key === key) ?? FONT_OPTIONS[0];

/** One Google Fonts stylesheet for just the families a design uses (null when it only uses self-hosted faces). */
export function designFontStylesheet(design: CertificateDesign): string | null {
  const used = new Set<string>();
  for (const k of TEXT_FIELD_KEYS) {
    const o = fontByKey(design.fields[k].font);
    if (o.google && design.fields[k].show) used.add(o.key);
  }
  if (used.size === 0) return null;
  const parts = [...used].map((key) => {
    const o = fontByKey(key);
    const lib = LIBRARY_FONTS.find((f) => f.family === o.google)!;
    return `family=${lib.family.replace(/ /g, "+")}:wght@${[...lib.weights].sort((a, b) => a - b).join(";")}`;
  });
  return `https://fonts.googleapis.com/css2?${parts.join("&")}&display=swap`;
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const pct = (min = -10, max = 110) => z.number().finite().min(min).max(max);
const langText = z.object({ ar: z.string().max(160), en: z.string().max(160) });

const textField = z.object({
  show: z.boolean(),
  x: pct(), // centre, % of the sheet width
  y: pct(), // centre, % of the sheet height
  size: z.number().finite().min(0.4).max(12), // cqw (1% of the sheet width)
  font: z.string().refine((k) => FONT_KEYS.includes(k)),
  weight: z.number().int().min(100).max(900),
  color: hex,
  maxW: z.number().finite().min(5).max(100), // % of the sheet width the text may use before it shrinks
  upper: z.boolean().optional(),
  text: langText.optional(),
});
export type TextField = z.infer<typeof textField>;

const qrField = z.object({
  show: z.boolean(),
  x: pct(),
  y: pct(),
  size: z.number().finite().min(4).max(30), // cqw
  color: hex, // frame and modules colour
  radius: z.number().finite().min(0).max(5), // frame corner radius in cqw
});
export type QrField = z.infer<typeof qrField>;

const SUPABASE_ORIGIN = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const UPLOAD_PREFIX = `${SUPABASE_ORIGIN}/storage/v1/object/public/certificate-templates/`;

/** Our own files only: bundled /brand/ artwork, or an upload from this project's certificate-templates bucket. */
export const isAllowedArtwork = (u: string): boolean =>
  /^\/brand\/[A-Za-z0-9._-]+\.(webp|png|jpe?g)$/.test(u) ||
  (SUPABASE_ORIGIN !== "" && u.startsWith(UPLOAD_PREFIX) && /^[0-9a-f-]{36}\.webp$/.test(u.slice(UPLOAD_PREFIX.length)));

const artwork = z.string().max(400).refine(isAllowedArtwork);

export const designSchema = z.object({
  v: z.literal(1),
  artwork,
  fields: z.object({
    title: textField,
    certifies: textField,
    name: textField,
    completed: textField,
    course: textField,
    subtitle: textField,
    score: textField,
    date: textField,
    number: textField,
    signerName: textField,
    signerTitle: textField,
    scanLabel: textField,
    qr: qrField,
  }),
});
export type CertificateDesign = z.infer<typeof designSchema>;

/** Returns a valid design or null (callers then use the classic layout). */
export function parseDesign(raw: unknown): CertificateDesign | null {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return null;
  const r = designSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export const FIELD_LABELS: Record<FieldKey, { ar: string; en: string }> = {
  title: { ar: "عنوان الشهادة", en: "Certificate title" },
  certifies: { ar: "سطر «تشهد بأن»", en: "“Certifies that” line" },
  name: { ar: "اسم الحاصل على الشهادة", en: "Holder name" },
  completed: { ar: "سطر «أتمّ دورة»", en: "“Completed” line" },
  course: { ar: "اسم الدورة", en: "Course title" },
  subtitle: { ar: "سطر إضافي (مثلًا عدد الساعات)", en: "Extra line (e.g. hours)" },
  score: { ar: "الدرجة", en: "Score" },
  date: { ar: "التاريخ", en: "Date" },
  number: { ar: "رقم الشهادة", en: "Certificate number" },
  signerName: { ar: "اسم الموقّع", en: "Signer name" },
  signerTitle: { ar: "صفة الموقّع", en: "Signer title" },
  scanLabel: { ar: "نص «امسح للتحقق»", en: "“Scan to verify” text" },
  qr: { ar: "رمز QR", en: "QR code" },
};

/** Default copy for the fixed-text fields (used when `text` is empty). */
export const DEFAULT_TEXT: Record<TextFieldKey, { ar: string; en: string }> = {
  title: { ar: "شهادة إتمام", en: "Certificate of Completion" },
  certifies: { ar: "تشهد منصة GENHEX بأن", en: "GENHEX certifies that" },
  completed: { ar: "قد أتمّ بنجاح دورة", en: "has successfully completed the course" },
  subtitle: { ar: "", en: "" },
  signerName: { ar: "Youssef Khairallah", en: "Youssef Khairallah" },
  signerTitle: { ar: "المدرّب", en: "Instructor" },
  scanLabel: { ar: "امسح للتحقق", en: "Scan to verify" },
  name: { ar: "", en: "" },
  course: { ar: "", en: "" },
  score: { ar: "", en: "" },
  date: { ar: "", en: "" },
  number: { ar: "", en: "" },
};

const tf = (o: Partial<TextField> & Pick<TextField, "x" | "y" | "size">): TextField => ({
  show: true,
  font: "plus-jakarta-sans",
  weight: 500,
  color: "#12254D",
  maxW: 60,
  ...o,
});

/** A sensible starting layout for a freshly uploaded artwork (everything is adjustable in the editor). */
export function defaultDesign(artworkUrl: string): CertificateDesign {
  return {
    v: 1,
    artwork: artworkUrl,
    fields: {
      title: tf({ x: 50, y: 30, size: 3.4, weight: 700, font: "plus-jakarta-sans", maxW: 70, show: false }),
      certifies: tf({ x: 50, y: 40, size: 1.5, maxW: 60, show: false }),
      name: tf({ x: 50, y: 52, size: 4, font: "cinzel", weight: 700, maxW: 62 }),
      completed: tf({ x: 50, y: 60, size: 1.5, maxW: 60, show: false }),
      course: tf({ x: 50, y: 68, size: 3.6, weight: 700, color: "#06B9E4", maxW: 70, upper: true }),
      subtitle: tf({ x: 50, y: 76, size: 1.6, weight: 700, maxW: 60, show: false, text: { ar: "", en: "" } }),
      score: tf({ x: 50, y: 82, size: 1.4, maxW: 40, show: false }),
      date: tf({ x: 50, y: 93, size: 1.3, maxW: 40 }),
      number: tf({ x: 86, y: 91, size: 0.95, font: "jetbrains-mono", weight: 700, maxW: 20 }),
      signerName: tf({ x: 50, y: 86, size: 1.7, weight: 700, maxW: 36 }),
      signerTitle: tf({ x: 50, y: 89.5, size: 1.2, maxW: 36 }),
      scanLabel: tf({ x: 86, y: 80, size: 0.95, weight: 700, maxW: 20 }),
      qr: { show: true, x: 86, y: 70, size: 9.5, color: "#06B9E4", radius: 1 },
    },
  };
}

/** The built-in "Python robot" design (matches migration 12's seed row). */
export function pythonDesign(): CertificateDesign {
  const d = defaultDesign("/brand/certificate-python.webp");
  d.fields.name = tf({ x: 50, y: 56.5, size: 4.2, font: "cinzel", weight: 700, color: "#12254D", maxW: 62 });
  d.fields.course = tf({ x: 50, y: 67.7, size: 4.6, font: "plus-jakarta-sans", weight: 700, color: "#06B9E4", maxW: 56, upper: true });
  d.fields.subtitle = tf({
    x: 50, y: 77.3, size: 2.0, weight: 700, color: "#12254D", maxW: 50,
    text: { ar: "١٨ ساعة تدريب", en: "18 HOURS OF TRAINING" },
  });
  d.fields.signerName = tf({ x: 50, y: 86.2, size: 1.8, weight: 700, color: "#12254D", maxW: 30 });
  d.fields.signerTitle = tf({ x: 50, y: 89.4, size: 1.35, weight: 500, color: "#12254D", maxW: 30 });
  d.fields.date = tf({ x: 50, y: 94, size: 1.15, weight: 500, color: "#12254D", maxW: 40 });
  d.fields.number = tf({ x: 90.2, y: 83.6, size: 0.85, font: "jetbrains-mono", weight: 700, color: "#12254D", maxW: 17 });
  d.fields.scanLabel = tf({ x: 90.2, y: 80.4, size: 0.95, weight: 700, color: "#12254D", maxW: 17, upper: true });
  d.fields.qr = { show: true, x: 90.2, y: 70.6, size: 10.2, color: "#12254D", radius: 1.2 };
  return d;
}
