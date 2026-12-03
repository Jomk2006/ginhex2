"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { Check, Copy, Search, Trash2, TriangleAlert, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  FONT_EXTENSIONS,
  GLYPHS_ARABIC,
  GLYPHS_DIGITS,
  GLYPHS_LOWER,
  GLYPHS_UPPER,
  LIBRARY_FONTS,
  MAX_FONT_FILE_BYTES,
  SAMPLE_ARABIC,
  SAMPLE_LATIN,
  fontFamilyCss,
  fontImportCss,
  libraryStylesheetUrl,
  type FontCategory,
  type LibraryFont,
} from "@/lib/labs/fonts";

type Filter = "all" | FontCategory;

interface UploadedFont {
  id: string;
  /** Display name (file name without extension). */
  name: string;
  /** Unique family name registered with the browser for this file. */
  family: string;
  bytes: number;
}

const FILTERS: { id: Filter; ar: string; en: string }[] = [
  { id: "all", ar: "الكل", en: "All" },
  { id: "sans", ar: "Sans", en: "Sans" },
  { id: "serif", ar: "Serif", en: "Serif" },
  { id: "mono", ar: "كود", en: "Mono" },
  { id: "arabic", ar: "عربي", en: "Arabic" },
];

const CATEGORY_LABEL: Record<FontCategory, { ar: string; en: string }> = {
  sans: { ar: "Sans", en: "Sans" },
  serif: { ar: "Serif", en: "Serif" },
  mono: { ar: "كود", en: "Mono" },
  arabic: { ar: "عربي", en: "Arabic" },
};

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied((c) => (c === text ? null : c)), 1500);
    } catch {
      /* clipboard unavailable: ignore */
    }
  }
  return { copied, copy };
}

function CopyRow({ label, copied, onCopy, isAr }: { label: string; copied: boolean; onCopy: () => void; isAr: boolean }) {
  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={`${isAr ? "نسخ" : "Copy"} ${label}`}
      className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border bg-muted/50 px-2.5 py-1.5 text-start text-xs transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B6BF]"
    >
      <span dir="ltr" className="min-w-0 truncate font-mono">{copied ? (isAr ? "تم النسخ" : "Copied") : label}</span>
      {copied ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
    </button>
  );
}

export function FontLibrary() {
  const isAr = useLocale() === "ar";
  const { copied, copy } = useCopy();
  const fileRef = useRef<HTMLInputElement>(null);

  const [text, setText] = useState("");
  const [size, setSize] = useState(32);
  const [weight, setWeight] = useState(400);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [uploads, setUploads] = useState<UploadedFont[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadSeq = useRef(0);
  const faces = useRef<Map<string, FontFace>>(new Map());

  // Load the library stylesheet only while this tab is open.
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = libraryStylesheetUrl();
    document.head.appendChild(link);
    const loaded = faces.current;
    return () => {
      link.remove();
      // Uploaded fonts live only for this tab session.
      for (const f of loaded.values()) document.fonts.delete(f);
      loaded.clear();
    };
  }, []);

  const q = query.trim().toLowerCase();
  const shown = LIBRARY_FONTS.filter((f) => (filter === "all" || f.category === filter) && (!q || f.family.toLowerCase().includes(q)));
  const L = (o: { ar: string; en: string }) => (isAr ? o.ar : o.en);

  function sampleFor(f: LibraryFont) {
    return text.trim() || (f.arabic ? SAMPLE_ARABIC : SAMPLE_LATIN);
  }

  async function onFile(file: File | undefined) {
    setUploadError(null);
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!FONT_EXTENSIONS.some((e) => lower.endsWith(e))) {
      setUploadError(isAr ? "النوع غير مدعوم. استخدم TTF أو OTF أو WOFF أو WOFF2." : "Unsupported type. Use TTF, OTF, WOFF or WOFF2.");
      return;
    }
    if (file.size > MAX_FONT_FILE_BYTES) {
      setUploadError(isAr ? "الملف أكبر من 5 ميجابايت." : "The file is larger than 5 MB.");
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const id = String(++uploadSeq.current);
      const family = `gx-upload-${id}`;
      // Parsed in the browser only: the file is never sent to a server.
      const face = new FontFace(family, buffer);
      await face.load();
      document.fonts.add(face);
      faces.current.set(id, face);
      setUploads((u) => [{ id, name: file.name.replace(/\.[^.]+$/, ""), family, bytes: file.size }, ...u]);
    } catch {
      setUploadError(isAr ? "تعذّرت قراءة الخط. تأكد أن الملف خط سليم." : "Couldn't read that font. Make sure the file is a valid font.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function removeUpload(id: string) {
    const face = faces.current.get(id);
    if (face) document.fonts.delete(face);
    faces.current.delete(id);
    setUploads((u) => u.filter((x) => x.id !== id));
  }

  return (
    <div className="flex flex-col gap-6">
      {/* shared controls */}
      <section aria-label={isAr ? "أدوات المعاينة" : "Preview controls"} className="grid gap-3 rounded-xl border border-border bg-card p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="font-medium">{isAr ? "نص المعاينة" : "Preview text"}</span>
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            dir="auto"
            placeholder={isAr ? "اكتب أي نص (لو فاضي يظهر نص تجريبي مناسب لكل خط)" : "Type any text (empty = a sample suited to each font)"}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">
            {isAr ? "الحجم" : "Size"}: <bdi dir="ltr">{size}px</bdi>
          </span>
          <input type="range" min={14} max={72} value={size} onChange={(e) => setSize(Number(e.target.value))} className="accent-[#00B6BF]" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{isAr ? "السُّمك" : "Weight"}</span>
          <select
            value={weight}
            onChange={(e) => setWeight(Number(e.target.value))}
            className="h-10 rounded-md border border-border bg-background px-2 text-sm"
          >
            <option value={400}>{isAr ? "عادي (400)" : "Regular (400)"}</option>
            <option value={500}>{isAr ? "متوسط (500)" : "Medium (500)"}</option>
            <option value={700}>{isAr ? "عريض (700)" : "Bold (700)"}</option>
          </select>
        </label>
      </section>

      {/* upload */}
      <section aria-labelledby="gx-font-upload" className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="gx-font-upload" className="flex items-center gap-2 text-base font-semibold">
              <Upload className="h-5 w-5 text-primary" aria-hidden="true" />
              {isAr ? "جرّب خطك الخاص" : "Preview your own font"}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {isAr
                ? "ارفع ملف خط (TTF أو OTF أو WOFF أو WOFF2، حتى 5 ميجابايت) وشوف شكله بالنص اللي تكتبه. الخط بيتفتح داخل متصفحك فقط، مش بيتبعت لأي سيرفر، ويختفي لما تقفل التبويب."
                : "Upload a font file (TTF, OTF, WOFF or WOFF2, up to 5 MB) and see it with your own text. It is read inside your browser only, never sent to a server, and disappears when you close the tab."}
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-[filter] hover:brightness-105 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#00B6BF]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            {isAr ? "اختر ملف خط" : "Choose a font file"}
            <input
              ref={fileRef}
              type="file"
              accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
              className="sr-only"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </label>
        </div>

        {uploadError && (
          <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {uploadError}
          </p>
        )}

        {uploads.length > 0 && (
          <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4">
            {uploads.map((u) => (
              <li key={u.id} className="rounded-lg border border-border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p dir="ltr" className="truncate font-mono text-sm font-semibold">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{Math.max(1, Math.round(u.bytes / 1024))} KB</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeUpload(u.id)}
                    aria-label={`${isAr ? "إزالة" : "Remove"} ${u.name}`}
                    className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B6BF]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <p
                  dir="auto"
                  className="mt-3 break-words leading-snug"
                  style={{ fontFamily: `"${u.family}", sans-serif`, fontSize: size, fontWeight: weight }}
                >
                  {text.trim() || `${SAMPLE_LATIN} ${SAMPLE_ARABIC}`}
                </p>
                <div className="mt-4 grid gap-1 border-t border-border pt-3 text-lg" style={{ fontFamily: `"${u.family}", sans-serif`, fontWeight: weight }}>
                  <p dir="ltr" className="break-all">{GLYPHS_UPPER}</p>
                  <p dir="ltr" className="break-all">{GLYPHS_LOWER}</p>
                  <p dir="ltr" className="break-all">{GLYPHS_DIGITS}</p>
                  <p dir="rtl" className="break-all">{GLYPHS_ARABIC}</p>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {isAr
                    ? "لو حرف ظهر بشكل مختلف أو كمربع، فالخط مش بيدعم الحرف ده."
                    : "A character that looks different or shows as a box is not supported by this font."}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* library */}
      <section aria-labelledby="gx-font-lib">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="gx-font-lib" className="text-base font-semibold">
              {isAr ? "أهم 20 خط" : "The 20 most useful fonts"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {isAr
                ? "كلها مفتوحة الترخيص من Google Fonts. اضغط لنسخ كود الاستخدام."
                : "All open-licence Google Fonts. Click a snippet to copy it."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label={isAr ? "تصفية حسب النوع" : "Filter by type"}>
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    filter === f.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {L(f)}
                </button>
              ))}
            </div>
            <label className="relative">
              <span className="sr-only">{isAr ? "ابحث عن خط" : "Search fonts"}</span>
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} dir="ltr" placeholder={isAr ? "ابحث..." : "Search..."} className="w-44 ps-9" />
            </label>
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="mt-6 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            {isAr ? "لا يوجد خط مطابق." : "No matching font."}
          </p>
        ) : (
          <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[repeat(2,minmax(0,1fr))]">
            {shown.map((f) => {
              const familyCss = fontFamilyCss(f);
              const importCss = fontImportCss(f);
              return (
                <li key={f.family} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 dir="ltr" className="truncate text-sm font-semibold">{f.family}</h3>
                      <p className="text-xs text-muted-foreground">{L(f.bestFor)}</p>
                    </div>
                    <div className="flex shrink-0 gap-1.5 text-[11px]">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{L(CATEGORY_LABEL[f.category])}</span>
                      {f.arabic && <span className="rounded-full bg-[#00B6BF]/15 px-2 py-0.5 font-medium text-foreground">{isAr ? "يدعم العربي" : "Arabic"}</span>}
                    </div>
                  </div>
                  <p
                    dir="auto"
                    className="min-h-16 break-words leading-snug"
                    style={{ fontFamily: `"${f.family}", ${f.generic}`, fontSize: size, fontWeight: weight }}
                  >
                    {sampleFor(f)}
                  </p>
                  <div className="grid gap-1.5">
                    <CopyRow label={familyCss} copied={copied === familyCss} onCopy={() => copy(familyCss)} isAr={isAr} />
                    <CopyRow label={importCss} copied={copied === importCss} onCopy={() => copy(importCss)} isAr={isAr} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
