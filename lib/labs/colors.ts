export interface NamedColor {
  hex: string;
  en: string;
  ar: string;
}

/** GENHEX brand palette (the only colors the site UI itself uses). */
export const BRAND_COLORS: NamedColor[] = [
  { hex: "#00B6BF", en: "GENHEX Cyan", ar: "سيان GENHEX" },
  { hex: "#343D46", en: "Graphite", ar: "رمادي جرافيت" },
  { hex: "#374049", en: "Slate", ar: "رمادي سليت" },
  { hex: "#313A43", en: "Deep Slate", ar: "رمادي داكن" },
  { hex: "#FFFFFF", en: "White", ar: "أبيض" },
];

/** Common web colors, handy as a quick reference. */
export const REFERENCE_COLORS: NamedColor[] = [
  { hex: "#000000", en: "Black", ar: "أسود" },
  { hex: "#FFFFFF", en: "White", ar: "أبيض" },
  { hex: "#808080", en: "Gray", ar: "رمادي" },
  { hex: "#C0C0C0", en: "Silver", ar: "فضي" },
  { hex: "#FF0000", en: "Red", ar: "أحمر" },
  { hex: "#DC143C", en: "Crimson", ar: "قرمزي" },
  { hex: "#800000", en: "Maroon", ar: "كستنائي" },
  { hex: "#FFA500", en: "Orange", ar: "برتقالي" },
  { hex: "#FF7F50", en: "Coral", ar: "مرجاني" },
  { hex: "#FFD700", en: "Gold", ar: "ذهبي" },
  { hex: "#FFFF00", en: "Yellow", ar: "أصفر" },
  { hex: "#00FF00", en: "Lime", ar: "ليموني" },
  { hex: "#008000", en: "Green", ar: "أخضر" },
  { hex: "#808000", en: "Olive", ar: "زيتوني" },
  { hex: "#40E0D0", en: "Turquoise", ar: "فيروزي" },
  { hex: "#00FFFF", en: "Cyan / Aqua", ar: "سماوي" },
  { hex: "#008080", en: "Teal", ar: "أزرق مخضر" },
  { hex: "#0000FF", en: "Blue", ar: "أزرق" },
  { hex: "#000080", en: "Navy", ar: "كحلي" },
  { hex: "#4169E1", en: "Royal Blue", ar: "أزرق ملكي" },
  { hex: "#800080", en: "Purple", ar: "بنفسجي" },
  { hex: "#4B0082", en: "Indigo", ar: "نيلي" },
  { hex: "#FF00FF", en: "Magenta", ar: "أرجواني" },
  { hex: "#FFC0CB", en: "Pink", ar: "وردي" },
  { hex: "#A52A2A", en: "Brown", ar: "بني" },
  { hex: "#F5F5DC", en: "Beige", ar: "بيج" },
];

/** Accepts "#abc", "abc", "#aabbcc", "aabbcc"; returns "#AABBCC" or null. */
export function normalizeHex(input: string): string | null {
  const m = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(m)) {
    return `#${m
      .split("")
      .map((c) => c + c)
      .join("")}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(m)) return `#${m}`.toUpperCase();
  return null;
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

/** Readable text color (dark or white) for a swatch background. */
export function readableOn(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.4 ? "#313A43" : "#FFFFFF";
}
