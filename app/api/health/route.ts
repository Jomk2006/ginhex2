import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Uptime-monitor target. Pings the Supabase Auth health endpoint (needs only the public
 * anon key) and returns 200 / 503. Exposes nothing beyond ok/not ok.
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let db = false;
  if (url && key) {
    try {
      const res = await fetch(`${url}/auth/v1/health`, {
        headers: { apikey: key },
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      });
      db = res.ok;
    } catch {
      db = false;
    }
  }
  return NextResponse.json({ ok: db, db }, { status: db ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
