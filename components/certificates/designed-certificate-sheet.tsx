import type { CSSProperties } from "react";
import type { CertificateSheetProps } from "@/components/certificates/certificate-sheet";
import {
  DEFAULT_TEXT,
  TEXT_FIELD_KEYS,
  designFontStylesheet,
  fontByKey,
  type CertificateDesign,
  type FieldKey,
  type TextFieldKey,
} from "@/lib/certificates/design";

const WRAPPABLE: TextFieldKey[] = ["course", "subtitle", "title", "certifies", "completed"];

export interface DesignedSheetProps extends CertificateSheetProps {
  design: CertificateDesign;
  /** Editor only: field currently selected (gets an outline) and the drag hook. */
  selected?: FieldKey | null;
  onFieldPointerDown?: (key: FieldKey, e: React.PointerEvent<HTMLElement>) => void;
}

/**
 * Renders a certificate from a stored design: template artwork + absolutely positioned fields.
 * Same A4-landscape sheet and cqw sizing as the classic layout, so screen, PDF and print match.
 */
export function DesignedCertificateSheet(p: DesignedSheetProps) {
  const { design: d } = p;
  const lang = p.isAr ? "ar" : "en";
  const anchorId = p.anchorId === undefined ? "genhex-certificate" : (p.anchorId ?? undefined);
  const stylesheet = designFontStylesheet(d);
  const host = new URL(p.verifyUrl).host;

  const textFor = (key: TextFieldKey): string => {
    switch (key) {
      case "name":
        return p.name;
      case "course":
        return p.courseTitle;
      case "date":
        return p.dateLabel;
      case "number":
        return p.certificateNumber;
      case "score":
        return p.score == null ? "" : `${p.isAr ? "الدرجة النهائية" : "Final score"}: ${p.score}%`;
      default: {
        const custom = d.fields[key].text?.[lang]?.trim();
        return custom ? custom : DEFAULT_TEXT[key][lang];
      }
    }
  };

  const interactive = (key: FieldKey) =>
    p.onFieldPointerDown
      ? {
          onPointerDown: (e: React.PointerEvent<HTMLElement>) => p.onFieldPointerDown!(key, e),
          "data-field": key,
          "data-selected": p.selected === key ? "true" : undefined,
        }
      : {};

  return (
    <div className="[container-type:inline-size] w-full">
      {stylesheet && <link rel="stylesheet" href={stylesheet} precedence="default" />}
      <div
        id={anchorId}
        dir={p.isAr ? "rtl" : "ltr"}
        className="gx-cert-sheet relative aspect-[297/210] w-full select-none overflow-hidden bg-white text-[#12254D]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- template artwork, sized by the sheet for PDF export */}
        <img src={d.artwork} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />

        {TEXT_FIELD_KEYS.map((key) => {
          const f = d.fields[key];
          if (!f.show) return null;
          const raw = textFor(key);
          // In the editor an empty field still gets a visible placeholder so it can be grabbed.
          const text = raw || (p.onFieldPointerDown ? `[${key}]` : "");
          if (!text) return null;
          const shown = f.upper ? text.toUpperCase() : text;
          // Fit the box: one line if it fits at >=60% of the size, otherwise two balanced lines
          // (shrunk further only if even two lines are too wide). Average glyph width per em depends on case/weight.
          const font = fontByKey(f.font);
          const k = (font.width ?? 0.6) * (f.upper ? 1.2 : 1) * (f.weight >= 700 ? 1.08 : 1);
          const oneLine = f.maxW / (Math.max(shown.length, 1) * k);
          const twoLines = f.maxW / (Math.ceil(shown.length / 2) * k);
          // Titles wrap once they'd drop below 60% of their size; names wrap earlier (below 80%) so a long
          // name stays big and readable on two lines instead of shrinking to a tiny single line.
          const wrapBelow = key === "name" ? 0.8 : 0.6;
          const canWrap = (WRAPPABLE.includes(key) || key === "name") && shown.includes(" ");
          const wrap = canWrap && oneLine < f.size * wrapBelow;
          const size = wrap ? Math.max(f.size * 0.55, Math.min(f.size, twoLines)) : Math.max(f.size * 0.35, Math.min(f.size, oneLine));
          const style: CSSProperties = {
            left: `${f.x}%`,
            top: `${f.y}%`,
            width: `${f.maxW}%`,
            transform: "translate(-50%, -50%)",
            fontSize: `${size.toFixed(3)}cqw`,
            fontFamily: font.css,
            fontWeight: f.weight,
            color: f.color,
            lineHeight: wrap ? 1.15 : 1.25,
          };
          const isLatinCode = key === "number";
          return (
            <p
              key={key}
              {...interactive(key)}
              className={`absolute text-center ${wrap ? "text-balance" : "whitespace-nowrap"}`}
              style={style}
              dir={isLatinCode ? "ltr" : undefined}
            >
              <bdi>{shown}</bdi>
            </p>
          );
        })}

        {d.fields.qr.show && (
          <div
            {...interactive("qr")}
            className="absolute bg-white [&>svg]:h-full [&>svg]:w-full"
            style={{
              left: `${d.fields.qr.x}%`,
              top: `${d.fields.qr.y}%`,
              width: `${d.fields.qr.size}cqw`,
              height: `${d.fields.qr.size}cqw`,
              transform: "translate(-50%, -50%)",
              border: `${Math.max(0.2, d.fields.qr.size * 0.025).toFixed(2)}cqw solid ${d.fields.qr.color}`,
              borderRadius: `${d.fields.qr.radius}cqw`,
              padding: `${(d.fields.qr.size * 0.05).toFixed(2)}cqw`,
            }}
            role="img"
            aria-label={DEFAULT_TEXT.scanLabel[lang]}
            title={host}
            dangerouslySetInnerHTML={{ __html: p.qrSvg }}
          />
        )}

        <span className="sr-only">
          {p.isAr ? "رقم الشهادة" : "Certificate no."}: {p.certificateNumber}
        </span>

        {p.revoked && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <span dir="ltr" className="-rotate-12 border-[0.5cqw] border-[#343D46] px-[3cqw] py-[1cqw] text-[8cqw] font-bold tracking-widest text-[#343D46]">
              {p.isAr ? "ملغاة" : "REVOKED"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
