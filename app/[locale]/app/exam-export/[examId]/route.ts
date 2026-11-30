import { z } from "zod";
import { getExamResults, localizeRows } from "@/lib/data/exam-results";
import { buildCsv, buildXlsx } from "@/lib/exams/export";

// Always generated on request from live data; never cached.
export const dynamic = "force-dynamic";

const uuid = z.string().uuid();

function json(status: number, error: string) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request, ctx: { params: Promise<{ locale: string; examId: string }> }) {
  const { locale: loc, examId } = await ctx.params;
  if (!uuid.safeParse(examId).success) return json(404, "not_found");
  const locale: "ar" | "en" = loc === "ar" ? "ar" : "en";
  const format = new URL(request.url).searchParams.get("format") === "csv" ? "csv" : "xlsx";

  const res = await getExamResults(examId);
  if (res.status === "unauthenticated") return json(401, "unauthenticated");
  if (res.status === "forbidden") return json(403, "forbidden");
  if (res.status === "not_found") return json(404, "not_found");
  if (res.status === "error") return json(500, "failed");

  const rows = localizeRows(res.rows, locale === "ar");
  const title = locale === "ar" ? res.exam.titleAr : res.exam.titleEn;
  // ASCII-only, fixed charset: the exam title is user-controlled and never reaches the header.
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `genhex-exam-results-${examId.slice(0, 8)}-${stamp}.${format}`;
  const headers = {
    "Cache-Control": "no-store",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "X-Content-Type-Options": "nosniff",
  };

  if (format === "csv") {
    return new Response(buildCsv(rows, locale), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  }
  const buf = await buildXlsx(rows, locale, title);
  return new Response(new Uint8Array(buf), {
    headers: {
      ...headers,
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Length": String(buf.length),
    },
  });
}
