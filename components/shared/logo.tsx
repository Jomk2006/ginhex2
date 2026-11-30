import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * Header/footer lockup: the official GENHEX hexagon mark (public/brand/genhex-icon*.png,
 * cut out of the supplied logo file with a transparent background, no redrawing)
 * next to a live "GENHEX" wordmark set in the brand wordmark font.
 *
 * Why not the original square JPEG: it is a tall icon-over-wordmark lockup on a
 * white, non-transparent background, so at header height the text was unreadable
 * and it needed a white plate to sit on any surface. The original file is kept
 * untouched in /public/brand/genhex-logo.jpeg for places that need the full lockup.
 *
 * Two mark variants (graphite cells vs light cells) swap with the theme through
 * the `.gx-logo-*` rules in globals.css; `onDark` forces the light variant for
 * surfaces that are dark regardless of theme (e.g. the home hero).
 */
export function Logo({
  className,
  height = 40,
  onDark = false,
  wordmark = true,
}: {
  className?: string;
  /** Height of the mark in px; the wordmark scales with it. */
  height?: number;
  onDark?: boolean;
  wordmark?: boolean;
}) {
  const t = useTranslations("brand");
  const width = Math.round(height * 0.89);

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} role="img" aria-label={t("logoAlt")}>
      <span className="relative inline-block shrink-0" style={{ height, width }} aria-hidden="true">
        <Image
          src="/brand/genhex-icon.png"
          alt=""
          width={width * 2}
          height={height * 2}
          className={cn("gx-logo-light absolute inset-0 h-full w-full object-contain", onDark && "hidden")}
          priority
        />
        <Image
          src="/brand/genhex-icon-dark.png"
          alt=""
          width={width * 2}
          height={height * 2}
          className={cn("gx-logo-dark absolute inset-0 hidden h-full w-full object-contain", onDark && "!block")}
          priority
        />
      </span>
      {wordmark ? (
        <span
          aria-hidden="true"
          dir="ltr"
          className={cn("brand-wordmark font-bold", onDark ? "text-white" : "gx-logo-text text-foreground")}
          style={{ fontSize: Math.round(height * 0.56) }}
        >
          GEN<span className={onDark ? "text-[#00B6BF]" : "gx-logo-hex"}>HEX</span>
        </span>
      ) : null}
    </span>
  );
}
