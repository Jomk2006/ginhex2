"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Round avatar from a user-supplied URL; falls back to the initial if the image can't load. */
export function Avatar({
  url,
  initial,
  className,
}: {
  url: string | null;
  initial: string;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(url) && failedUrl !== url;

  return showImage ? (
    // eslint-disable-next-line @next/next/no-img-element -- user-supplied URL on arbitrary hosts, so Next/Image remote patterns can't apply
    <img
      src={url ?? undefined}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(url)}
      className={cn("rounded-full object-cover", className)}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn("flex items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground shadow-xs", className)}
    >
      {initial}
    </span>
  );
}
