import { NextResponse, type NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/middleware";
import { decodeJwtClaims } from "@/lib/auth/decode-claims";
import { buildCsp } from "@/lib/csp";
import { ROLE_HOME_PATH, ROLE_SEGMENT_GUARDS, DEFAULT_LOCALE } from "@/types/domain";

const intlMiddleware = createIntlMiddleware(routing);

const AUTH_PAGES = ["/sign-in", "/sign-up"];

function stripLocale(pathname: string): string {
  const match = pathname.match(/^\/(en|ar)(\/.*)?$/);
  return match ? (match[2] ?? "/") : pathname;
}

export async function proxy(request: NextRequest) {
  // 0. CSP nonce. Set on the *request* headers so Next.js can read it while
  //    rendering (and next-intl copies request headers when it rewrites).
  const nonce = btoa(crypto.randomUUID());
  const secure =
    request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const csp = buildCsp(nonce, { isDev: process.env.NODE_ENV === "development", secure });
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", csp);

  const res = await handle(request);
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

/**
 * Redirect while carrying over every cookie already set on `from` (the refreshed Supabase
 * session + locale cookies). A bare NextResponse.redirect() would drop them, so a token
 * refresh that happened in this very request would be lost on the redirect.
 */
function redirectKeepingCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

async function handle(request: NextRequest) {
  // 1. Locale routing/rewriting first — this establishes the response
  //    next-intl owns (locale cookie, rewritten pathname).
  const intlResponse = intlMiddleware(request);

  // 2. Refresh the Supabase session on top of that response so both
  //    locale and auth cookies land on the same outgoing response.
  const { response, user, session } = await updateSession(request, intlResponse);

  const pathWithoutLocale = stripLocale(request.nextUrl.pathname);
  const isAppRoute = pathWithoutLocale.startsWith("/app");
  const isAuthPage = AUTH_PAGES.some((p) => pathWithoutLocale.startsWith(p));

  const localeMatch = request.nextUrl.pathname.match(/^\/(en|ar)(\/|$)/);
  const locale = localeMatch ? localeMatch[1] : DEFAULT_LOCALE;

  // 3. Auth gate — protected /app/* requires a signed-in user.
  if (isAppRoute && !user) {
    const signInUrl = new URL(`/${locale}/sign-in`, request.url);
    signInUrl.searchParams.set("redirect_to", request.nextUrl.pathname);
    return redirectKeepingCookies(signInUrl, response);
  }

  if (user) {
    const claims = decodeJwtClaims(session?.access_token ?? "");
    // The JWT claim only exists if the optional access-token hook is enabled.
    // Without it we must NOT guess a role (that would bounce instructors and
    // admins to the student area); /app resolves it server-side from profiles.
    const role = claims.user_role;

    // 4. Signed-in users hitting sign-in/sign-up land on their dashboard.
    if (isAuthPage) {
      return redirectKeepingCookies(new URL(`/${locale}${role ? ROLE_HOME_PATH[role] : "/app"}`, request.url), response);
    }

    // 5. Bare /app → redirect to the role's home dashboard.
    if (role && (pathWithoutLocale === "/app" || pathWithoutLocale === "/app/")) {
      return redirectKeepingCookies(new URL(`/${locale}${ROLE_HOME_PATH[role]}`, request.url), response);
    }

    // 6. Role-segment guard — a student can't load /app/instructor/*, etc.
    //    NOTE (per schema design): this is UX-level routing only. Every
    //    underlying table still enforces the real boundary via RLS, so
    //    this check being bypassed somehow would not leak data.
    for (const guard of role ? ROLE_SEGMENT_GUARDS : []) {
      if (pathWithoutLocale.startsWith(guard.prefix) && role !== guard.role) {
        return redirectKeepingCookies(new URL(`/${locale}${ROLE_HOME_PATH[role!]}`, request.url), response);
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Run on everything except static assets, images, Next internals and the locale-free
    // /auth/callback route handler (Supabase code exchange; must not be rewritten to /[locale]/...).
    "/((?!_next/static|_next/image|favicon.ico|fonts/|labs/|auth/callback|api/health|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
