"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { VideoFrame } from "@/components/learn/video-frame";

// Minimal shape of the YouTube IFrame API this component uses — enough
// to stay type-safe without pulling in the full @types/youtube package.
interface YTPlayer {
  getCurrentTime(): number;
}
interface YTOnStateChangeEvent {
  data: number;
  target: YTPlayer;
}

const YT_PLAYER_STATE = { ENDED: 0, PLAYING: 1, PAUSED: 2 } as const;

interface YTPlayerConstructor {
  // Attaches to an EXISTING iframe (src must carry enablejsapi=1), so React owns
  // the iframe and its attributes (referrerpolicy, sandbox, allow) and the
  // player keeps working for playback even if this script never loads.
  new (element: HTMLIFrameElement, options: { events?: { onStateChange?: (event: YTOnStateChangeEvent) => void } }): YTPlayer;
}

declare global {
  interface Window {
    YT?: { Player: YTPlayerConstructor };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const API_TIMEOUT_MS = 12_000;
let apiLoadPromise: Promise<void> | null = null;

function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (apiLoadPromise) return apiLoadPromise;
  apiLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      apiLoadPromise = null; // allow a later retry
      reject(new Error("YouTube IFrame API failed to load"));
    };
    const timer = setTimeout(fail, API_TIMEOUT_MS);
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      previous?.();
      resolve();
    };
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return apiLoadPromise;
}

const noopSubscribe = () => () => {};
const REPORT_INTERVAL_MS = 10_000;
const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;
// YouTube's title / channel link / watch-later / share cluster lives in the top
// ~48-56px of the embed. The bottom control bar (incl. the logo next to it) is
// deliberately NOT covered: blocking it would break play/seek/volume.
const YT_TOP_BLOCKER_PX = 56;

export function YouTubePlayer({
  youtubeVideoId,
  genhexId,
  onProgress,
  onTrackingUnavailable,
}: {
  youtubeVideoId: string;
  /** Viewer code for the on-video watermark (fetched server-side). */
  genhexId: string;
  /** Called periodically (and on pause/end) with the current watched seconds. */
  onProgress: (seconds: number) => void;
  /** Called if the IFrame API can't load, so the UI can offer manual completion. */
  onTrackingUnavailable?: () => void;
}) {
  const isAr = useLocale() === "ar";
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => "");
  const [iframeEl, setIframeEl] = useState<HTMLIFrameElement | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onProgressRef = useRef(onProgress);
  const onUnavailableRef = useRef(onTrackingUnavailable);
  useEffect(() => {
    onProgressRef.current = onProgress;
    onUnavailableRef.current = onTrackingUnavailable;
  });

  useEffect(() => {
    if (!iframeEl) return;
    let cancelled = false;

    loadYouTubeApi()
      .then(() => {
        if (cancelled || !window.YT) return;
        new window.YT.Player(iframeEl, {
          events: {
            onStateChange: (event) => {
              if (intervalRef.current) clearInterval(intervalRef.current);
              if (event.data === YT_PLAYER_STATE.PLAYING) {
                intervalRef.current = setInterval(() => {
                  onProgressRef.current(Math.floor(event.target.getCurrentTime()));
                }, REPORT_INTERVAL_MS);
              } else {
                onProgressRef.current(Math.floor(event.target.getCurrentTime()));
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) onUnavailableRef.current?.();
      });

    return () => {
      cancelled = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
      // No player.destroy(): it would remove the iframe React owns.
    };
  }, [iframeEl]);

  if (!VIDEO_ID_RE.test(youtubeVideoId)) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-black px-4 text-center text-sm text-white/60">
        {isAr ? "معرّف فيديو YouTube غير صالح" : "Invalid YouTube video ID"}
      </div>
    );
  }
  if (!origin) return <div className="aspect-video w-full rounded-lg bg-black" aria-hidden="true" />;

  const params = new URLSearchParams({
    enablejsapi: "1",
    origin,
    modestbranding: "1",
    rel: "0",
    iv_load_policy: "3",
    disablekb: "1",
    playsinline: "1",
    controls: "1",
    fs: "0", // our wrapper-level fullscreen button keeps the watermark visible
    cc_load_policy: "0",
  });
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeVideoId)}?${params}`;

  return (
    <VideoFrame
      src={src}
      title={isAr ? "فيديو الدرس" : "Lesson video"}
      genhexId={genhexId}
      allow="autoplay; encrypted-media; picture-in-picture"
      // No allow-popups*: "Watch on YouTube" / logo / share links cannot open new tabs.
      sandbox="allow-scripts allow-same-origin"
      topBlockerPx={YT_TOP_BLOCKER_PX}
      onIframeMount={setIframeEl}
    />
  );
}
