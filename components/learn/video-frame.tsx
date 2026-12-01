"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { Loader2, Maximize2, Minimize2, RefreshCw, TriangleAlert } from "lucide-react";

/**
 * Shared shell for every lesson video: ONE wrapper element holds the iframe, the
 * viewer watermark and the click-blockers, and that wrapper (not the iframe) is
 * the fullscreen target, so overlays stay visible in fullscreen. The embedded
 * players' own fullscreen buttons are disabled when ours works (YouTube fs=0,
 * no allowfullscreen on the Drive frame) because iframe-native fullscreen would
 * hide every sibling overlay.
 *
 * HONEST LIMITS: none of this stops screen recording, a phone camera or a
 * determined user (devtools can delete the overlays). The watermark is a
 * deterrent / traceability aid, and the blockers only remove casual exits to
 * Google Drive / YouTube; they are not a security boundary.
 */

const WATERMARK_POSITIONS = [
  { top: "20%", start: "6%" },
  { top: "46%", start: "52%" },
  { top: "68%", start: "22%" },
] as const;
const WATERMARK_MOVE_MS = 25_000;
const LOAD_TIMEOUT_MS = 20_000;
const CORNER_BLOCKER_PX = 56;

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

const noopSubscribe = () => () => {};

function Watermark({ code }: { code: string }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // fixed position
    const t = setInterval(() => setIndex((i) => (i + 1) % WATERMARK_POSITIONS.length), WATERMARK_MOVE_MS);
    return () => clearInterval(t);
  }, []);

  const pos = WATERMARK_POSITIONS[index];
  return (
    <span
      dir="ltr"
      aria-hidden="true"
      className="pointer-events-none absolute z-10 select-none font-mono text-[10px] font-medium tracking-wider text-white/40 transition-[inset-block-start,inset-inline-start] duration-[2000ms] ease-in-out motion-reduce:transition-none sm:text-xs"
      style={{
        insetBlockStart: pos.top,
        insetInlineStart: pos.start,
        textShadow: "0 1px 3px rgb(0 0 0 / 0.7)",
      }}
    >
      {code}
    </span>
  );
}

export function VideoFrame({
  src,
  title,
  genhexId,
  allow,
  sandbox,
  topBlockerPx,
  blockerMode = "full",
  onIframeMount,
  onLoaded,
}: {
  src: string;
  title: string;
  /** Viewer code, fetched server-side by the page. Empty string hides the watermark. */
  genhexId: string;
  allow: string;
  sandbox?: string;
  /** Height of the transparent strip covering the embed's title bar / pop-out / share hot-zone. */
  topBlockerPx: number;
  /** "full" = whole top strip (YouTube, whose seek bar is at the bottom); "corners" = only both top corners (Drive). */
  blockerMode?: "full" | "corners";
  onIframeMount?: (el: HTMLIFrameElement | null) => void;
  onLoaded?: () => void;
}) {
  const isAr = useLocale() === "ar";
  const wrapperRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [nativeFs, setNativeFs] = useState(false);
  const [pseudoFs, setPseudoFs] = useState(false);
  const isFull = nativeFs || pseudoFs;

  // Iframe is mounted client-side only so its attributes are final at first navigation.
  useEffect(() => {
    if (!mounted || status !== "loading") return;
    const t = setTimeout(() => setStatus("failed"), LOAD_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [mounted, status, attempt]);

  useEffect(() => {
    const sync = () => {
      const d = document as FsDoc;
      const el = d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
      setNativeFs(!!el && el === wrapperRef.current);
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  // Pseudo-fullscreen (iOS Safari has no element fullscreen): fixed overlay + Esc to exit.
  useEffect(() => {
    if (!pseudoFs) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPseudoFs(false);
    document.addEventListener("keydown", onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [pseudoFs]);

  const toggleFullscreen = useCallback(async () => {
    const el = wrapperRef.current as FsEl | null;
    const d = document as FsDoc;
    if (!el) return;
    try {
      if (nativeFs) {
        await (d.exitFullscreen?.() ?? d.webkitExitFullscreen?.());
      } else if (pseudoFs) {
        setPseudoFs(false);
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
        // Phones: watch in landscape. Best effort (unsupported on iOS/desktop).
        try {
          await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape");
        } catch {
          /* not supported / not allowed: ignore */
        }
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      } else {
        setPseudoFs(true);
      }
    } catch {
      setPseudoFs(true);
    }
  }, [nativeFs, pseudoFs]);

  const retry = () => {
    setStatus("loading");
    setAttempt((a) => a + 1);
  };

  const t = {
    loading: isAr ? "جارٍ تحميل الفيديو…" : "Loading video…",
    failed: isAr ? "تعذّر تشغيل الفيديو" : "The video couldn't be played",
    hint: isAr
      ? "تحقّق من اتصالك بالإنترنت أو من إعدادات الحظر (مانع الإعلانات / VPN) ثم أعد المحاولة."
      : "Check your connection or any blocker (ad-blocker / VPN), then try again.",
    retry: isAr ? "إعادة المحاولة" : "Retry",
    enter: isAr ? "ملء الشاشة" : "Fullscreen",
    exit: isAr ? "إنهاء ملء الشاشة" : "Exit fullscreen",
  };

  return (
    <div
      ref={wrapperRef}
      className={
        nativeFs
          ? // Real fullscreen: the UA already sizes the element to the visible screen.
            // Do NOT force h-dvh / w-screen here: on Android they exceed the visible
            // area and clip the embed's bottom controls.
            "fixed inset-0 overflow-hidden bg-black"
          : pseudoFs
            ? "fixed inset-0 z-[100] overflow-hidden bg-black"
            : "relative aspect-video w-full min-w-0 overflow-hidden rounded-lg bg-black"
      }
    >
      {mounted && (
        <iframe
          key={attempt}
          ref={onIframeMount}
          src={src}
          title={title}
          className="absolute inset-0 h-full w-full border-0"
          allow={allow}
          sandbox={sandbox}
          referrerPolicy="strict-origin-when-cross-origin"
          loading="eager"
          onLoad={() => {
            setStatus("ready");
            onLoaded?.();
          }}
        />
      )}

      {status === "ready" && (
        <>
          {/* Transparent click-blockers over the embed's title bar / pop-out / share hot-zone. */}
          {blockerMode === "full" ? (
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 z-20 select-none"
              style={{ height: topBlockerPx }}
            />
          ) : (
            <>
              {/* Corners only: Drive's mobile player puts its SEEK BAR along the top
                  edge, so a full-width strip would make seeking impossible on phones. */}
              <div aria-hidden="true" className="absolute start-0 top-0 z-20 select-none" style={{ height: topBlockerPx, width: CORNER_BLOCKER_PX }} />
              <div aria-hidden="true" className="absolute end-0 top-0 z-20 select-none" style={{ height: topBlockerPx, width: CORNER_BLOCKER_PX }} />
            </>
          )}
          {genhexId ? <Watermark code={genhexId} /> : null}
        </>
      )}

      {status === "loading" && (
        <div role="status" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black text-sm text-white/70">
          <Loader2 className="h-6 w-6 animate-spin text-[#00B6BF]" aria-hidden="true" />
          <span>{t.loading}</span>
        </div>
      )}

      {status === "failed" && (
        <div role="alert" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black px-6 text-center text-white">
          <TriangleAlert className="h-7 w-7 text-[#00B6BF]" aria-hidden="true" />
          <p className="text-sm font-medium">{t.failed}</p>
          <p className="max-w-sm text-xs text-white/60">{t.hint}</p>
          <button
            type="button"
            onClick={retry}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#00B6BF] px-4 text-sm font-semibold text-[#374049]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t.retry}
          </button>
        </div>
      )}

      {/* In real fullscreen the system back gesture / Esc exits, so no overlay button
          (it used to sit on top of Drive's seek bar). iOS pseudo-fullscreen has no
          system exit, so there the button sits mid-edge, clear of Drive's top and
          bottom control rows. */}
      {status !== "failed" && mounted && !nativeFs && (
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFull ? t.exit : t.enter}
          title={isFull ? t.exit : t.enter}
          className={`absolute z-40 inline-flex h-9 w-9 ${pseudoFs ? "start-2 top-1/2 -translate-y-1/2" : "end-2 top-2"} items-center justify-center rounded-md bg-black/50 text-white/90 backdrop-blur-sm hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-[#00B6BF]`}
        >
          {isFull ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}
