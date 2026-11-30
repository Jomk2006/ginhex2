import ExcelJS from "exceljs";

/** Pure generators (no Next/Supabase imports) so they can be unit-tested in plain node. */
export interface ResultRow {
  name: string;
  genhexId: string;
  scorePercent: number | null;
  passed: boolean | null;
  attemptsUsed: number;
  submittedAt: Date | null;
}

export interface ExportLabels {
  sheet: string;
  name: string;
  code: string;
  score: string;
  result: string;
  attempts: string;
  submittedAt: string;
  pass: string;
  fail: string;
}

export const LABELS: Record<"ar" | "en", ExportLabels> = {
  en: { sheet: "Results", name: "Name", code: "GENHEX code", score: "Score %", result: "Result", attempts: "Attempts used", submittedAt: "Submitted at (UTC)", pass: "Pass", fail: "Fail" },
  ar: { sheet: "النتائج", name: "الاسم", code: "كود GENHEX", score: "الدرجة %", result: "النتيجة", attempts: "المحاولات المستخدمة", submittedAt: "وقت التسليم (UTC)", pass: "ناجح", fail: "راسب" },
};

/** Neutralise spreadsheet formula injection: =, +, -, @, tab, CR at the start (also after leading whitespace). */
export function safeCell(value: string): string {
  const v = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  return /^\s*[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

function fmtDate(d: Date | null): string {
  return d ? d.toISOString().slice(0, 16).replace("T", " ") : "";
}

function cells(r: ResultRow, l: ExportLabels): [string, string, number | string, string, number, string] {
  return [
    safeCell(r.name),
    safeCell(r.genhexId),
    r.scorePercent ?? "",
    r.passed == null ? "" : r.passed ? l.pass : l.fail,
    r.attemptsUsed,
    fmtDate(r.submittedAt),
  ];
}

function csvField(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** UTF-8 CSV with BOM (Excel needs it to read Arabic) and CRLF line endings. */
export function buildCsv(rows: ResultRow[], locale: "ar" | "en"): string {
  const l = LABELS[locale];
  const header = [l.name, l.code, l.score, l.result, l.attempts, l.submittedAt];
  const lines = [header, ...rows.map((r) => cells(r, l))].map((row) => row.map(csvField).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export async function buildXlsx(rows: ResultRow[], locale: "ar" | "en", title: string): Promise<Buffer> {
  const l = LABELS[locale];
  const wb = new ExcelJS.Workbook();
  wb.creator = "GENHEX";
  wb.created = new Date();
  const ws = wb.addWorksheet(l.sheet, {
    views: [{ rightToLeft: locale === "ar", state: "frozen", ySplit: 2 }],
  });
  ws.columns = [
    { width: 34 }, { width: 16 }, { width: 11 }, { width: 11 }, { width: 18 }, { width: 20 },
  ];
  // Row 1: exam title (safe text), row 2: header.
  ws.mergeCells(1, 1, 1, 6);
  const t = ws.getCell(1, 1);
  t.value = safeCell(title);
  t.font = { bold: true, size: 13, color: { argb: "FF343D46" } };
  t.alignment = { vertical: "middle", horizontal: locale === "ar" ? "right" : "left" };
  ws.getRow(1).height = 24;

  const head = ws.getRow(2);
  head.values = [l.name, l.code, l.score, l.result, l.attempts, l.submittedAt];
  head.height = 22;
  head.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF343D46" } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });

  for (const r of rows) {
    const row = ws.addRow(cells(r, l));
    // Force text for user-controlled cells so Excel never interprets them.
    row.getCell(1).numFmt = "@";
    row.getCell(2).numFmt = "@";
    row.getCell(3).numFmt = "0.00";
    row.getCell(3).alignment = { horizontal: "center" };
    row.getCell(4).alignment = { horizontal: "center" };
    row.getCell(5).alignment = { horizontal: "center" };
    row.getCell(6).alignment = { horizontal: "center" };
  }
  ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: 6 } };
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}
