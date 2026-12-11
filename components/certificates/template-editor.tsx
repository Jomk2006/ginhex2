"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import QRCode from "qrcode";
import { ImageUp, Loader2, Save, TriangleAlert, CheckCircle2 } from "lucide-react";
import { saveCertificateTemplateAction, uploadTemplateArtworkAction, type TemplateError } from "@/actions/certificate-templates";
import { DesignedCertificateSheet } from "@/components/certificates/designed-certificate-sheet";
import { sampleSheetProps } from "@/lib/certificates/sample";
import {
  DEFAULT_TEXT,
  FIELD_LABELS,
  FONT_OPTIONS,
  STATIC_TEXT_FIELDS,
  TEXT_FIELD_KEYS,
  defaultDesign,
  fontByKey,
  type CertificateDesign,
  type FieldKey,
  type TextField,
  type TextFieldKey,
} from "@/lib/certificates/design";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Link } from "@/i18n/navigation";

const ERRORS: Record<TemplateError, { ar: string; en: string }> = {
  signInRequired: { ar: "سجّل الدخول أولًا.", en: "Please sign in first." },
  notAdmin: { ar: "هذه الصفحة للأدمن فقط.", en: "Admins only." },
  fileMissing: { ar: "اختر صورة أولًا.", en: "Choose an image first." },
  fileTooLarge: { ar: "الصورة أكبر من 6 ميجابايت.", en: "The image is larger than 6 MB." },
  badImage: { ar: "الملف ليس صورة صالحة. استخدم PNG أو JPG أو WebP.", en: "That is not a valid image. Use PNG, JPG or WebP." },
  imageTooBig: { ar: "مقاس الصورة غير مناسب (الحد الأدنى 600×400 والأقصى 8000 بكسل).", en: "Image size not supported (min 600×400, max 8000 px)." },
  invalidDesign: { ar: "إعدادات التصميم غير صالحة.", en: "The design settings are not valid." },
  nameMissing: { ar: "اكتب اسمًا للقالب.", en: "Enter a template name." },
  notFound: { ar: "القالب غير موجود.", en: "Template not found." },
  isDefault: { ar: "ده القالب الافتراضي.", en: "This is the default template." },
  inUse: { ar: "فيه شهادات مصدرة بالقالب ده.", en: "Certificates were issued with this template." },
  builtIn: { ar: "القالب الأساسي لا يُحذف.", en: "The built-in template can't be deleted." },
  generic: { ar: "حصل خطأ. حاول مرة أخرى.", en: "Something went wrong. Try again." },
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export function TemplateEditor({
  templateId,
  initialName,
  initialDesign,
}: {
  templateId: string | null;
  initialName: string;
  initialDesign: CertificateDesign | null;
}) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const L = (o: { ar: string; en: string }) => (isAr ? o.ar : o.en);
  const router = useRouter();

  const [name, setName] = useState(initialName);
  const [design, setDesign] = useState<CertificateDesign | null>(initialDesign);
  const [selected, setSelected] = useState<FieldKey>("name");
  const [previewAr, setPreviewAr] = useState(isAr);
  const [qrSvg, setQrSvg] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [uploading, startUpload] = useTransition();
  const [saving, startSave] = useTransition();
  const [aspect, setAspect] = useState<number | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const designRef = useRef(design);
  const stopDragRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDragRef.current?.(), []);
  useEffect(() => {
    designRef.current = design;
  }, [design]);

  useEffect(() => {
    QRCode.toString("https://ginhex2.vercel.app/verify/sample", {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 0,
      color: { dark: "#313A43", light: "#FFFFFF" },
    }).then(setQrSvg, () => setQrSvg(""));
  }, []);

  const patchText = useCallback((key: TextFieldKey, patch: Partial<TextField>) => {
    setDesign((d) => (d ? { ...d, fields: { ...d.fields, [key]: { ...d.fields[key], ...patch } } } : d));
  }, []);
  const patchQr = useCallback((patch: Partial<CertificateDesign["fields"]["qr"]>) => {
    setDesign((d) => (d ? { ...d, fields: { ...d.fields, qr: { ...d.fields.qr, ...patch } } } : d));
  }, []);
  const patchPos = useCallback(
    (key: FieldKey, x: number, y: number) => {
      if (key === "qr") patchQr({ x, y });
      else patchText(key, { x, y });
    },
    [patchQr, patchText],
  );

  // Drag a field on the preview: the sheet's width/height are the 100% of x/y.
  function onFieldPointerDown(key: FieldKey, e: React.PointerEvent<HTMLElement>) {
    const sheet = sheetRef.current;
    const d = designRef.current;
    if (!sheet || !d) return;
    e.preventDefault();
    setSelected(key);
    const rect = sheet.getBoundingClientRect();
    const f = d.fields[key];
    const startX = e.clientX;
    const startY = e.clientY;
    const ox = f.x;
    const oy = f.y;
    const move = (ev: PointerEvent) => {
      let nx = clamp(ox + ((ev.clientX - startX) / rect.width) * 100, 0, 100);
      const ny = clamp(oy + ((ev.clientY - startY) / rect.height) * 100, 0, 100);
      if (Math.abs(nx - 50) < 0.7) nx = 50; // snap to the horizontal centre
      patchPos(key, round1(nx), round1(ny));
    };
    stopDragRef.current?.();
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      stopDragRef.current = null;
    };
    stopDragRef.current = up;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  function onUpload(file: File | null) {
    if (!file) return;
    setMessage(null);
    const fd = new FormData();
    fd.set("file", file);
    startUpload(async () => {
      const res = await uploadTemplateArtworkAction(fd);
      if (res.error || !res.url) {
        setMessage({ kind: "error", text: L(ERRORS[res.error ?? "generic"]) });
        return;
      }
      if (res.width && res.height) setAspect(res.width / res.height);
      setDesign((d) => (d ? { ...d, artwork: res.url! } : defaultDesign(res.url!)));
    });
  }

  function save() {
    if (!design) return;
    setMessage(null);
    startSave(async () => {
      const res = await saveCertificateTemplateAction(templateId, name, design);
      if (res.error || !res.id) {
        setMessage({ kind: "error", text: L(ERRORS[res.error ?? "generic"]) });
        return;
      }
      setMessage({ kind: "ok", text: L({ ar: "تم الحفظ.", en: "Saved." }) });
      if (!templateId) router.replace(`/${locale}/app/admin/certificates/templates/${res.id}`);
      else router.refresh();
    });
  }

  const sel = design && selected !== "qr" ? design.fields[selected] : null;
  const font = sel ? fontByKey(sel.font) : null;

  return (
    <div className="gx-tpl-editor flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-sm">
          <span className="font-medium">{L({ ar: "اسم القالب", en: "Template name" })}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={L({ ar: "مثال: شهادة بايثون", en: "e.g. Python certificate" })} />
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border-strong bg-card/60 px-4 py-2 text-sm font-medium shadow-xs hover:bg-muted">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ImageUp className="h-4 w-4" aria-hidden="true" />}
          {design ? L({ ar: "تغيير صورة التيمبلت", en: "Replace template image" }) : L({ ar: "ارفع صورة التيمبلت", en: "Upload template image" })}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => {
              onUpload(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
        </label>
        <Button type="button" onClick={save} disabled={saving || !design}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
          {L({ ar: "حفظ القالب", en: "Save template" })}
        </Button>
        <Link href="/app/admin/certificates/templates" className="gx-link text-sm">
          {L({ ar: "رجوع للقوالب", en: "Back to templates" })}
        </Link>
      </div>

      {templateId && (
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {L({
            ar: "تنبيه: أي تعديل هنا بيتطبّق كمان على الشهادات اللي اتصدرت قبل كده بنفس القالب. لو عايز تحافظ عليها زي ما هي، اعمل «نسخ» من صفحة القوالب وعدّل النسخة.",
            en: "Note: changes here also apply to certificates already issued with this template. To keep those as they are, use “Duplicate” on the templates page and edit the copy.",
          })}
        </p>
      )}

      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={`flex items-start gap-2 text-sm ${message.kind === "error" ? "text-destructive" : "text-primary"}`}>
          {message.kind === "error" ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
          {message.text}
        </p>
      )}

      {!design ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-card p-8 text-center text-sm text-muted-foreground">
          {L({
            ar: "ابدأ برفع صورة خلفية الشهادة (PNG أو JPG أو WebP، يفضّل بالعرض ونسبة قريبة من A4). بعدها تقدر تسحب كل بيان لمكانه وتختار الخط واللون.",
            en: "Start by uploading the certificate background (PNG, JPG or WebP, landscape and close to A4). Then drag every field into place and pick its font and colour.",
          })}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{L({ ar: "اسحب أي بيان على الشهادة لتغيير مكانه، أو اخترْه من القائمة.", en: "Drag any field on the sheet to move it, or pick it from the list." })}</span>
              <span className="inline-flex overflow-hidden rounded-md border border-border-strong" role="group" aria-label={L({ ar: "لغة المعاينة", en: "Preview language" })}>
                {([false, true] as const).map((ar) => (
                  <button
                    key={String(ar)}
                    type="button"
                    onClick={() => setPreviewAr(ar)}
                    aria-pressed={previewAr === ar}
                    className={`px-3 py-1 text-xs font-medium ${previewAr === ar ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}
                  >
                    {ar ? "AR" : "EN"}
                  </button>
                ))}
              </span>
            </div>
            <div ref={sheetRef} className="overflow-hidden rounded-xl border border-border shadow-md">
              <DesignedCertificateSheet
                {...sampleSheetProps(previewAr, qrSvg || "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><rect width='10' height='10' fill='#313A43'/></svg>")}
                design={design}
                selected={selected}
                onFieldPointerDown={onFieldPointerDown}
              />
            </div>
            {aspect && Math.abs(aspect - 297 / 210) / (297 / 210) > 0.08 && (
              <p className="mt-2 text-xs text-muted-foreground">
                {L({
                  ar: "نسبة الصورة مختلفة عن A4 بالعرض، فهتتقصّ من الأطراف بالطباعة. الأفضل صورة نسبتها 297×210.",
                  en: "The image ratio differs from A4 landscape, so its edges are cropped when printed. A 297×210 ratio is best.",
                })}
              </p>
            )}
          </div>

          <aside className="flex min-w-0 flex-col gap-3">
            <ul className="grid grid-cols-2 gap-1.5 text-xs" aria-label={L({ ar: "بيانات الشهادة", en: "Certificate fields" })}>
              {([...TEXT_FIELD_KEYS, "qr"] as FieldKey[]).map((k) => {
                const shown = design.fields[k].show;
                return (
                  <li key={k} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelected(k)}
                      aria-pressed={selected === k}
                      className={`flex w-full min-w-0 items-center gap-1.5 rounded-md border px-2 py-1.5 text-start ${selected === k ? "border-primary bg-accent" : "border-border bg-card hover:bg-muted"} ${shown ? "" : "opacity-55"}`}
                    >
                      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${shown ? "bg-primary" : "bg-border-strong"}`} />
                      <span className="truncate">{L(FIELD_LABELS[k])}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="rounded-xl border border-border bg-card p-3 text-sm shadow-xs">
              <p className="mb-2 font-semibold">{L(FIELD_LABELS[selected])}</p>
              <label className="mb-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={design.fields[selected].show}
                  onChange={(e) => (selected === "qr" ? patchQr({ show: e.target.checked }) : patchText(selected, { show: e.target.checked }))}
                />
                {L({ ar: "إظهار على الشهادة", en: "Show on the certificate" })}
              </label>

              {sel && font && (
                <div className="flex flex-col gap-2.5">
                  {STATIC_TEXT_FIELDS.includes(selected as TextFieldKey) && (
                    <>
                      {(["ar", "en"] as const).map((lng) => (
                        <label key={lng} className="flex flex-col gap-1">
                          <span className="text-xs font-medium">{lng === "ar" ? L({ ar: "النص بالعربي", en: "Arabic text" }) : L({ ar: "النص بالإنجليزي", en: "English text" })}</span>
                          <Input
                            dir={lng === "ar" ? "rtl" : "ltr"}
                            maxLength={160}
                            value={sel.text?.[lng] ?? ""}
                            placeholder={DEFAULT_TEXT[selected as TextFieldKey][lng]}
                            onChange={(e) =>
                              patchText(selected as TextFieldKey, { text: { ar: sel.text?.ar ?? "", en: sel.text?.en ?? "", [lng]: e.target.value } })
                            }
                          />
                        </label>
                      ))}
                    </>
                  )}
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium">{L({ ar: "الخط", en: "Font" })}</span>
                    <Select
                      value={sel.font}
                      onChange={(e) => {
                        const f = fontByKey(e.target.value);
                        const weight = f.weights.includes(sel.weight) ? sel.weight : f.weights[f.weights.length - 1];
                        patchText(selected as TextFieldKey, { font: f.key, weight });
                      }}
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-medium">{L({ ar: "السُّمك", en: "Weight" })}</span>
                      <Select value={nearestWeight(font.weights, sel.weight)} onChange={(e) => patchText(selected as TextFieldKey, { weight: Number(e.target.value) })}>
                        {font.weights.map((w) => (
                          <option key={w} value={w}>
                            {w === 400 ? L({ ar: "عادي", en: "Regular" }) : w === 700 ? L({ ar: "عريض (Bold)", en: "Bold" }) : String(w)}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-medium">{L({ ar: "اللون", en: "Colour" })}</span>
                      <span className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label={L({ ar: "اختيار اللون", en: "Pick colour" })}
                          value={sel.color}
                          onChange={(e) => patchText(selected as TextFieldKey, { color: e.target.value.toUpperCase() })}
                          className="h-10 w-11 shrink-0 cursor-pointer rounded-md border border-border-strong bg-transparent p-0.5"
                        />
                        <HexInput value={sel.color} onCommit={(c) => patchText(selected as TextFieldKey, { color: c })} />
                      </span>
                    </label>
                  </div>
                  <Slider
                    label={L({ ar: "حجم الخط", en: "Size" })}
                    value={sel.size}
                    min={0.5}
                    max={9}
                    step={0.05}
                    onChange={(v) => patchText(selected as TextFieldKey, { size: v })}
                  />
                  <Slider
                    label={L({ ar: "أقصى عرض للنص (%)", en: "Max text width (%)" })}
                    value={sel.maxW}
                    min={8}
                    max={100}
                    step={1}
                    onChange={(v) => patchText(selected as TextFieldKey, { maxW: v })}
                  />
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={!!sel.upper} onChange={(e) => patchText(selected as TextFieldKey, { upper: e.target.checked })} />
                    {L({ ar: "حروف كبيرة (للإنجليزي)", en: "UPPERCASE (Latin text)" })}
                  </label>
                </div>
              )}

              {selected === "qr" && (
                <div className="flex flex-col gap-2.5">
                  <Slider label={L({ ar: "حجم الـ QR", en: "QR size" })} value={design.fields.qr.size} min={5} max={22} step={0.1} onChange={(v) => patchQr({ size: v })} />
                  <Slider label={L({ ar: "استدارة الإطار", en: "Corner radius" })} value={design.fields.qr.radius} min={0} max={4} step={0.1} onChange={(v) => patchQr({ radius: v })} />
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium">{L({ ar: "لون الإطار", en: "Frame colour" })}</span>
                    <input
                      type="color"
                      value={design.fields.qr.color}
                      onChange={(e) => patchQr({ color: e.target.value.toUpperCase() })}
                      className="h-10 w-16 cursor-pointer rounded-md border border-border-strong bg-transparent p-0.5"
                    />
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {L({ ar: "نقاط الـ QR نفسها تفضل داكنة على أبيض علشان تتقري بالموبايل.", en: "The QR dots themselves stay dark on white so phones can scan them." })}
                  </p>
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
                <NumberField
                  label={L({ ar: "المكان أفقي X (%)", en: "Position X (%)" })}
                  value={design.fields[selected].x}
                  onChange={(v) => patchPos(selected, clamp(v, 0, 100), design.fields[selected].y)}
                />
                <NumberField
                  label={L({ ar: "المكان رأسي Y (%)", en: "Position Y (%)" })}
                  value={design.fields[selected].y}
                  onChange={(v) => patchPos(selected, design.fields[selected].x, clamp(v, 0, 100))}
                />
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

const nearestWeight = (weights: number[], w: number) => weights.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a), weights[0]);

/** Hex colour box: keeps what you type until it is a full #RRGGBB, then applies it. */
function HexInput({ value, onCommit }: { value: string; onCommit: (c: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      dir="ltr"
      maxLength={7}
      value={draft ?? value}
      className="font-mono"
      aria-label="Hex"
      onChange={(e) => {
        const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
        if (!/^#[0-9a-fA-F]{0,6}$/.test(v)) return;
        if (v.length === 7) {
          setDraft(null);
          onCommit(v.toUpperCase());
        } else setDraft(v.toUpperCase());
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex items-center justify-between text-xs font-medium">
        {label}
        <span className="font-mono text-muted-foreground" dir="ltr">{round1(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={clamp(value, min, max)} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium">{label}</span>
      <Input type="number" dir="ltr" step={0.1} min={0} max={100} value={round1(value)} onChange={(e) => Number.isFinite(e.target.valueAsNumber) && onChange(e.target.valueAsNumber)} />
    </label>
  );
}
