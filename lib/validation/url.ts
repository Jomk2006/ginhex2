import { z } from "zod";

/** True only for absolute http(s) URLs; rejects javascript:, data:, vbscript:, file: etc. */
export function isSafeHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Zod: a valid absolute http(s) URL (z.string().url() alone also accepts javascript:). */
export const httpUrl = z.string().max(2000).refine(isSafeHttpUrl, { message: "invalid url" });
