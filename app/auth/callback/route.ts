import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { LOCALES, DEFAULT_LOCALE, type Locale } from "@/types/domain";

// Handles the redirect back from both Google OAuth and Supabase email
// links (password reset, sign-up confirmation) — both use the PKCE
// `code` exchange flow.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const localeParam = searchParams.get("locale");
  // Locale: explicit ?locale=, else the "/ar/..." or "/en/..." prefix of ?next= (password-reset links
  // only carry `next`), else the default.
  const nextLocale = next?.match(/^\/(ar|en)(\/|$)/)?.[1];
  const locale: Locale = LOCALES.includes(localeParam as Locale)
    ? (localeParam as Locale)
    : LOCALES.includes(nextLocale as Locale)
      ? (nextLocale as Locale)
      : DEFAULT_LOCALE;

  if (!code) {
    return NextResponse.redirect(`${origin}/${locale}/sign-in?error=missing_code`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session) {
    return NextResponse.redirect(`${origin}/${locale}/sign-in?error=auth_callback_failed`);
  }

  const safeNext = sameOriginLocalePath(next, origin);
  if (safeNext) {
    return NextResponse.redirect(safeNext);
  }

  // /app resolves the real role from public.profiles (the JWT has no role claim
  // unless the optional access-token hook is enabled), so instructors/admins
  // signing in with Google land on their own home, not the student one.
  return NextResponse.redirect(`${origin}/${locale}/app`);
}

/**
 * Open-redirect guard: `next` is only honoured when it resolves to the same
 * origin AND points inside a locale ("/ar/..." or "/en/..."). Rejects
 * "@evil.com", ".evil.com", "//evil.com", "/\evil.com" and absolute URLs.
 */
function sameOriginLocalePath(next: string | null, origin: string): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  try {
    const url = new URL(next, origin);
    if (url.origin !== origin) return null;
    if (!/^\/(ar|en)(\/|$)/.test(url.pathname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}
