import "server-only";
import { parseAttendanceFile, type ParsedRow } from "@/lib/import/parse-attendance-file";

/** One certificate row after reading + validating the admin's sheet. Safe to send to the browser. */
export interface BatchRow {
  /** 1-based spreadsheet row number (header is row 1), for error messages. */
  line: number;
  nameAr: string;
  nameEn: string;
  courseAr: string;
  courseEn: string;
  score: number | null;
  /** YYYY-MM-DD */
  issuedOn: string;
  /** Machine codes the UI translates: nameMissing | nameTooLong | courseMissing | courseTooLong | scoreInvalid | dateInvalid */
  errors: string[];
}

export interface BatchDefaults {
  courseAr: string;
  courseEn: string;
  issuedOn: string;
}

export const MAX_BATCH_ROWS = 500;
const MAX_NAME = 120;
const MAX_COURSE = 200;

// Header aliases (after normalisation: lower-case, no spaces/underscores/hyphens/diacritics/hamza variants).
const ALIASES: Record<string, string[]> = {
  name: ["name", "fullname", "student", "studentname", "الاسم", "اسم", "الاسمالكامل", "اسمالطالب", "الطالب"],
  nameAr: ["namear", "arabicname", "arname", "الاسمبالعربي", "الاسمعربي", "اسمعربي", "الاسمبالعربية", "الاسمالعربي"],
  nameEn: ["nameen", "englishname", "enname", "الاسمبالانجليزي", "الاسمانجليزي", "اسمانجليزي", "الاسمبالانجليزية", "الاسمالانجليزي"],
  score: ["score", "grade", "result", "percent", "percentage", "mark", "الدرجة", "الدرجه", "النتيجة", "النتيجه", "النسبة", "النسبه"],
  course: ["course", "coursename", "subject", "الدورة", "الدوره", "الكورس", "المادة", "الماده"],
  courseAr: ["coursear", "الدورةبالعربي", "الدورهبالعربي", "الكورسبالعربي", "اسمالدورةعربي"],
  courseEn: ["courseen", "الدورةبالانجليزي", "الدورهبالانجليزي", "الكورسبالانجليزي", "اسمالدورةانجليزي"],
  date: ["date", "completiondate", "issuedon", "التاريخ", "تاريخالاتمام", "تاريخالانتهاء"],
};

function normHeader(h: string): string {
  return h
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[ً-ٰٟ]/g, "") // Arabic diacritics
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\s_\-.()/]+/g, "");
}

// Normalise the alias list the same way so "تاريخ الإتمام" matches.
const ALIAS_LOOKUP = new Map<string, string>();
for (const [field, list] of Object.entries(ALIASES)) for (const a of list) ALIAS_LOOKUP.set(normHeader(a), field);

/** Exact alias first; otherwise "name/course + language word" in any order ("Name (English)", "الاسم - عربي"...). */
function fieldFor(header: string): string | undefined {
  const h = normHeader(header);
  const exact = ALIAS_LOOKUP.get(h);
  if (exact) return exact;
  const isName = /name|اسم/.test(h);
  const isCourse = /course|دور|كورس/.test(h);
  const en = /english|انجليز|(?:^|[^a-z])en$/.test(h) || h.endsWith("en");
  const ar = /arabic|عرب/.test(h) || h.endsWith("ar");
  if (isCourse) return en ? "courseEn" : ar ? "courseAr" : undefined;
  if (isName) return en ? "nameEn" : ar ? "nameAr" : undefined;
  return undefined;
}

function pick(row: ParsedRow): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(row)) {
    const field = fieldFor(key);
    if (!field || out[field] !== undefined) continue;
    out[field] = val == null ? "" : String(val).trim();
  }
  return out;
}

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function westernDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d))).replace(/٫/g, ".").replace(/٬/g, "");
}

function hasArabic(s: string): boolean {
  return /[؀-ۿ]/.test(s);
}

/** "92", "92%", "٩٢", "0.92" (Excel percent cell) -> 92. Returns undefined when not a number. */
export function parseScore(raw: string): number | null | undefined {
  const s = westernDigits(raw.trim()).replace("%", "").replace(",", ".").trim();
  if (s === "") return null;
  if (!/^\d+(\.\d+)?$/.test(s)) return undefined;
  let n = Number(s);
  if (n > 0 && n <= 1 && s.includes(".")) n *= 100; // Excel stores 92% as 0.92
  n = Math.round(n * 100) / 100;
  return n >= 0 && n <= 100 ? n : undefined;
}

/** ISO string / yyyy-mm-dd / dd/mm/yyyy -> yyyy-mm-dd, or undefined when invalid. Empty -> null. */
export function parseDate(raw: string): string | null | undefined {
  const s = westernDigits(raw.trim());
  if (s === "") return null;
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) {
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])]; // Egypt: day first
  } else return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  if (y < 2000 || y > 2100) return undefined;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function validateRow(
  input: { nameAr: string; nameEn: string; courseAr: string; courseEn: string; score: string | number | null; issuedOn: string },
  line: number
): BatchRow {
  const errors: string[] = [];
  const nameAr = input.nameAr.trim();
  const nameEn = input.nameEn.trim();
  const courseAr = input.courseAr.trim();
  const courseEn = input.courseEn.trim();
  if (!nameAr || !nameEn) errors.push("nameMissing");
  if (nameAr.length > MAX_NAME || nameEn.length > MAX_NAME) errors.push("nameTooLong");
  if (!courseAr || !courseEn) errors.push("courseMissing");
  if (courseAr.length > MAX_COURSE || courseEn.length > MAX_COURSE) errors.push("courseTooLong");
  const score = typeof input.score === "number" ? input.score : parseScore(String(input.score ?? ""));
  if (score === undefined) errors.push("scoreInvalid");
  const date = parseDate(input.issuedOn);
  if (date === undefined || date === null) errors.push("dateInvalid");
  return {
    line,
    nameAr,
    nameEn,
    courseAr,
    courseEn,
    score: score ?? null,
    issuedOn: date ?? "",
    errors,
  };
}

/** Reads an .xlsx/.csv upload into validated rows. Throws FILE_TOO_LARGE | TOO_MANY_ROWS | NO_ROWS. */
export async function readCertificateSheet(buffer: ArrayBuffer, defaults: BatchDefaults): Promise<BatchRow[]> {
  const parsed = await parseAttendanceFile(buffer);
  if (parsed.length === 0) throw new Error("NO_ROWS");
  if (parsed.length > MAX_BATCH_ROWS) throw new Error("TOO_MANY_ROWS");

  return parsed.map((raw, i) => {
    const f = pick(raw);
    // Names: explicit AR/EN columns win; a single "name" column is detected by script and mirrored.
    let nameAr = f.nameAr ?? "";
    let nameEn = f.nameEn ?? "";
    const generic = f.name ?? "";
    if (generic) {
      if (!nameAr && hasArabic(generic)) nameAr = generic;
      if (!nameEn && !hasArabic(generic)) nameEn = generic;
    }
    // Only one script available: the certificate shows that same name in both languages.
    if (!nameAr) nameAr = nameEn || generic;
    if (!nameEn) nameEn = nameAr || generic;

    // Course: a course column in the row wins (a single one is mirrored to both languages);
    // otherwise the defaults typed by the admin in the form are used.
    let courseAr = "";
    let courseEn = "";
    if (f.courseAr || f.courseEn || f.course) {
      courseAr = f.courseAr ?? "";
      courseEn = f.courseEn ?? "";
      if (f.course) {
        if (hasArabic(f.course)) courseAr ||= f.course;
        else courseEn ||= f.course;
      }
      courseAr ||= courseEn;
      courseEn ||= courseAr;
    } else {
      courseAr = defaults.courseAr;
      courseEn = defaults.courseEn;
    }

    return validateRow(
      { nameAr, nameEn, courseAr, courseEn, score: f.score ?? "", issuedOn: f.date ? f.date : defaults.issuedOn },
      i + 2
    );
  });
}
