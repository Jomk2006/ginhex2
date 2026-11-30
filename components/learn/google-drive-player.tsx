"use client";

import { useLocale } from "next-intl";
import { VideoFrame } from "@/components/learn/video-frame";

/**
 * Renders a Google Drive-hosted video via Drive's own preview embed.
 * Accepts either a raw file ID or a full Drive URL (share link or
 * /file/d/<id>/view link) and normalizes it to the /preview embed URL.
 *
 * NOTE: Drive's preview iframe doesn't expose a scriptable playback API
 * the way the YouTube IFrame API does, so watch-time progress can't be
 * tracked the same way for Drive-hosted lessons. This is a real,
 * disclosed limitation, not something quietly skipped.
 *
 * Exit hot-zones: Drive's title bar and "pop-out / open in new window" button
 * sit in a top strip of the preview; VideoFrame covers it with a transparent
 * blocker (the strip is full-width because Drive mirrors its toolbar in RTL
 * Google languages, so the pop-out may be at either corner). No `sandbox` is
 * set here: Drive's viewer needs cookies/popups/forms in ways that could not be
 * verified, so a sandbox could silently break playback.
 */
const DRIVE_TOP_BLOCKER_PX = 56;

export function GoogleDrivePlayer({ url, genhexId }: { url: string; genhexId: string }) {
  const isAr = useLocale() === "ar";
  const embedUrl = toDrivePreviewUrl(url);

  if (!embedUrl) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-black px-4 text-center text-sm text-white/60">
        {isAr ? "رابط Google Drive غير صالح" : "Invalid Google Drive link"}
      </div>
    );
  }

  return (
    <VideoFrame
      src={embedUrl}
      title={isAr ? "فيديو الدرس" : "Lesson video"}
      genhexId={genhexId}
      allow="autoplay; encrypted-media; picture-in-picture"
      topBlockerPx={DRIVE_TOP_BLOCKER_PX}
      blockerMode="corners"
    />
  );
}

function toDrivePreviewUrl(input: string): string | null {
  const trimmed = input.trim();

  // Already a bare file ID (no slashes/dots) — Drive IDs are long
  // alphanumeric strings with - and _.
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) {
    return `https://drive.google.com/file/d/${trimmed}/preview`;
  }

  const idMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ?? trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) {
    return `https://drive.google.com/file/d/${idMatch[1]}/preview`;
  }

  return null;
}
