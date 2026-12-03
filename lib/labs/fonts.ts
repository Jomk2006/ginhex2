/**
 * The Labs font library: 20 typefaces that cover almost every website, document or design
 * made for GENHEX audiences (Latin + Arabic). All are open-licence Google Fonts.
 * `weights` lists only the weights that family really ships (Google rejects others).
 */

export type FontCategory = "sans" | "serif" | "mono" | "arabic";

export interface LibraryFont {
  family: string;
  category: FontCategory;
  /** Has real Arabic glyphs (not just a fallback). */
  arabic: boolean;
  weights: number[];
  /** CSS generic fallback for the copy-paste snippet. */
  generic: "sans-serif" | "serif" | "monospace";
  bestFor: { ar: string; en: string };
}

export const LIBRARY_FONTS: LibraryFont[] = [
  { family: "Inter", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "واجهات وتطبيقات ونصوص طويلة", en: "UI, apps and long reading" } },
  { family: "Roboto", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "تطبيقات أندرويد وصفحات عامة", en: "Android apps and general pages" } },
  { family: "Open Sans", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "مواقع ومقالات، واضح جدًا", en: "Sites and articles, very legible" } },
  { family: "Montserrat", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "عناوين وشعارات عصرية", en: "Modern headlines and logos" } },
  { family: "Poppins", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "عناوين مستديرة ودودة", en: "Friendly geometric headings" } },
  { family: "Lato", category: "sans", arabic: false, weights: [400, 700], generic: "sans-serif", bestFor: { ar: "نصوص رسمية هادئة", en: "Calm, professional body text" } },
  { family: "Nunito", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "تعليم وأطفال، حواف ناعمة", en: "Education and kids, soft corners" } },
  { family: "DM Sans", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "منتجات رقمية نظيفة", en: "Clean digital products" } },
  { family: "Plus Jakarta Sans", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "عناوين المنصة (خط GENHEX)", en: "GENHEX headings" } },
  { family: "Space Grotesk", category: "sans", arabic: false, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "تقنية وشعارات (خط شعار GENHEX)", en: "Tech and wordmarks (GENHEX logo text)" } },
  { family: "Playfair Display", category: "serif", arabic: false, weights: [400, 500, 700], generic: "serif", bestFor: { ar: "عناوين فاخرة وشهادات", en: "Elegant headlines and certificates" } },
  { family: "Merriweather", category: "serif", arabic: false, weights: [400, 700], generic: "serif", bestFor: { ar: "قراءة طويلة على الشاشة", en: "Long on-screen reading" } },
  { family: "JetBrains Mono", category: "mono", arabic: false, weights: [400, 500, 700], generic: "monospace", bestFor: { ar: "أكواد ومحررات", en: "Code and editors" } },
  { family: "Cairo", category: "arabic", arabic: true, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "عناوين ونصوص عربية عامة", en: "General Arabic headings and text" } },
  { family: "Tajawal", category: "arabic", arabic: true, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "واجهات عربية خفيفة", en: "Light Arabic interfaces" } },
  { family: "IBM Plex Sans Arabic", category: "arabic", arabic: true, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "نص المنصة العربي", en: "GENHEX Arabic body text" } },
  { family: "Almarai", category: "arabic", arabic: true, weights: [400, 700], generic: "sans-serif", bestFor: { ar: "نصوص عربية مقروءة", en: "Readable Arabic text" } },
  { family: "Readex Pro", category: "arabic", arabic: true, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "عناوين المنصة العربية", en: "GENHEX Arabic headings" } },
  { family: "Amiri", category: "arabic", arabic: true, weights: [400, 700], generic: "serif", bestFor: { ar: "نسخ كلاسيكي للكتب والاقتباسات", en: "Classic Naskh for books and quotes" } },
  { family: "Noto Kufi Arabic", category: "arabic", arabic: true, weights: [400, 500, 700], generic: "sans-serif", bestFor: { ar: "عناوين كوفية قوية", en: "Strong Kufi headlines" } },
];

/** One Google Fonts CSS URL for the whole library (weights ascending, as Google requires). */
export function libraryStylesheetUrl(): string {
  const families = LIBRARY_FONTS.map(
    (f) => `family=${f.family.replace(/ /g, "+")}:wght@${[...f.weights].sort((a, b) => a - b).join(";")}`,
  );
  return `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`;
}

export function fontFamilyCss(f: LibraryFont): string {
  return `font-family: "${f.family}", ${f.generic};`;
}

export function fontImportCss(f: LibraryFont): string {
  const w = [...f.weights].sort((a, b) => a - b).join(";");
  return `@import url("https://fonts.googleapis.com/css2?family=${f.family.replace(/ /g, "+")}:wght@${w}&display=swap");`;
}

export const SAMPLE_LATIN = "Build what's next. Learn it. Prove it. 0123456789";
export const SAMPLE_ARABIC = "ابنِ القادم. تعلّم وأثبت مستواك. ٠١٢٣٤٥٦٧٨٩";
export const GLYPHS_UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const GLYPHS_LOWER = "abcdefghijklmnopqrstuvwxyz";
export const GLYPHS_DIGITS = "0123456789 !?@#%&()+=";
export const GLYPHS_ARABIC = "أبتثجحخدذرزسشصضطظعغفقكلمنهوي ءآإؤئة ٠١٢٣٤٥٦٧٨٩";

export const MAX_FONT_FILE_BYTES = 5 * 1024 * 1024;
export const FONT_EXTENSIONS = [".ttf", ".otf", ".woff", ".woff2"];
