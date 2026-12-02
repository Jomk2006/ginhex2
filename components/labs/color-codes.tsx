"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { Check, Copy } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  BRAND_COLORS,
  REFERENCE_COLORS,
  hexToRgb,
  normalizeHex,
  readableOn,
  rgbToHsl,
  type NamedColor,
} from "@/lib/labs/colors";

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied((c) => (c === text ? null : c)), 1500);
    } catch {
      /* clipboard unavailable (insecure context / denied): ignore */
    }
  }
  return { copied, copy };
}

function Swatch({ color, isAr, copied, onCopy }: { color: NamedColor; isAr: boolean; copied: boolean; onCopy: () => void }) {
  const fg = readableOn(color.hex);
  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={`${isAr ? "نسخ" : "Copy"} ${color.hex} ${isAr ? color.ar : color.en}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-border text-start transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B6BF]"
    >
      <span
        className="flex h-16 items-end justify-end p-2"
        style={{ backgroundColor: color.hex, color: fg }}
        aria-hidden="true"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />}
      </span>
      <span className="flex flex-col gap-0.5 bg-background px-3 py-2">
        <span className="text-xs text-muted-foreground">{isAr ? color.ar : color.en}</span>
        <span dir="ltr" className="font-mono text-sm font-semibold">
          {copied ? (isAr ? "تم النسخ" : "Copied") : color.hex}
        </span>
      </span>
    </button>
  );
}

export function ColorCodes() {
  const isAr = useLocale() === "ar";
  const { copied, copy } = useCopy();
  const [input, setInput] = useState("#00B6BF");
  const hex = normalizeHex(input);
  const rgb = hex ? hexToRgb(hex) : null;
  const hsl = rgb ? rgbToHsl(rgb) : null;
  const values = hex && rgb && hsl
    ? [
        { label: "HEX", value: hex },
        { label: "RGB", value: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` },
        { label: "HSL", value: `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)` },
      ]
    : [];

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="gx-conv" className="rounded-lg border border-border p-4">
        <h2 id="gx-conv" className="text-sm font-semibold">
          {isAr ? "حوّل أي كود لون" : "Convert any color code"}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {isAr
            ? "اكتب كود hex (٣ أو ٦ خانات، بـ # أو من غيرها) أو اختار لون، وهتشوفه بصيغ HEX وRGB وHSL."
            : "Type a hex code (3 or 6 digits, with or without #) or pick a color to see it as HEX, RGB and HSL."}
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-[auto_1fr]">
          <div className="flex items-center gap-3">
            <input
              type="color"
              aria-label={isAr ? "اختر لونًا" : "Pick a color"}
              value={hex ? hex.toLowerCase() : "#000000"}
              onChange={(e) => setInput(e.target.value.toUpperCase())}
              className="h-11 w-14 cursor-pointer rounded-md border border-border bg-transparent p-1"
            />
            <Input
              dir="ltr"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Hex"
              aria-invalid={hex ? undefined : true}
              maxLength={7}
              spellCheck={false}
              className="w-32 font-mono"
              placeholder="#00B6BF"
            />
          </div>
          {hex ? (
            <div className="flex flex-wrap items-center gap-2">
              {values.map((v) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => copy(v.value)}
                  aria-label={`${isAr ? "نسخ" : "Copy"} ${v.label}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-[#00B6BF]"
                >
                  <span className="text-xs text-muted-foreground">{v.label}</span>
                  <span dir="ltr" className="font-mono">
                    {copied === v.value ? (isAr ? "تم النسخ" : "Copied") : v.value}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p role="alert" className="self-center text-sm text-destructive">
              {isAr ? "كود غير صالح. مثال: #00B6BF أو #0BF" : "Invalid code. Example: #00B6BF or #0BF"}
            </p>
          )}
        </div>
      </section>

      {[
        { id: "gx-brand", title: isAr ? "ألوان GENHEX" : "GENHEX palette", list: BRAND_COLORS },
        { id: "gx-ref", title: isAr ? "ألوان شائعة" : "Common colors", list: REFERENCE_COLORS },
      ].map((group) => (
        <section key={group.id} aria-labelledby={group.id}>
          <h2 id={group.id} className="mb-3 text-sm font-semibold">
            {group.title}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {group.list.map((c) => (
              <Swatch key={`${group.id}-${c.hex}-${c.en}`} color={c} isAr={isAr} copied={copied === c.hex} onCopy={() => copy(c.hex)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
