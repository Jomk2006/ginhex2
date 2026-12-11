"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { readCertificateSheet, validateRow, parseDate, type BatchRow, MAX_BATCH_ROWS } from "@/lib/import/certificate-sheet";
import type { Json } from "@/types/database.types";

export interface PreviewBatchResult {
  error?: "signInRequired" | "notAdmin" | "fileMissing" | "fileTooLarge" | "tooManyRows" | "noRows" | "parseFailed" | "dateInvalid";
  rows?: BatchRow[];
}
export interface IssueBatchResult {
  error?: "signInRequired" | "notAdmin" | "invalidRows" | "labelMissing" | "generic";
  batchId?: string;
  count?: number;
}

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, error: "signInRequired" as const };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return { supabase, error: "notAdmin" as const };
  return { supabase, error: null };
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Step 1: read the uploaded sheet and return validated rows. Writes nothing. */
export async function previewCertificateBatchAction(formData: FormData): Promise<PreviewBatchResult> {
  const { error } = await requireAdmin();
  if (error) return { error };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "fileMissing" };
  const courseAr = String(formData.get("courseAr") ?? "").trim().slice(0, 200);
  const courseEn = String(formData.get("courseEn") ?? "").trim().slice(0, 200);
  const issuedOnRaw = String(formData.get("issuedOn") ?? "").trim();
  const issuedOn = issuedOnRaw === "" ? today() : parseDate(issuedOnRaw);
  if (!issuedOn) return { error: "dateInvalid" };

  try {
    const rows = await readCertificateSheet(await file.arrayBuffer(), { courseAr, courseEn, issuedOn });
    return { rows };
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (code === "FILE_TOO_LARGE") return { error: "fileTooLarge" };
    if (code === "TOO_MANY_ROWS") return { error: "tooManyRows" };
    if (code === "NO_ROWS") return { error: "noRows" };
    console.error("previewCertificateBatchAction failed", code || e);
    return { error: "parseFailed" };
  }
}

const RowSchema = z.object({
  line: z.number().int().min(1).max(100000),
  nameAr: z.string().max(400),
  nameEn: z.string().max(400),
  courseAr: z.string().max(600),
  courseEn: z.string().max(600),
  score: z.number().min(0).max(100).nullable(),
  issuedOn: z.string().max(10),
});
const InputSchema = z.object({ label: z.string().trim().min(1).max(200), rows: z.array(RowSchema).min(1).max(MAX_BATCH_ROWS) });

/** Step 2: issue every row as a verifiable certificate (all-or-nothing, in one database transaction). */
export async function issueCertificateBatchAction(label: string, rows: BatchRow[], templateId?: string | null): Promise<IssueBatchResult> {
  const { supabase, error } = await requireAdmin();
  if (error) return { error };

  const parsed = InputSchema.safeParse({ label, rows });
  if (!parsed.success) return { error: label.trim() ? "invalidRows" : "labelMissing" };

  // Never trust the browser's copy: re-validate every row on the server.
  const checked = parsed.data.rows.map((r) => validateRow(r, r.line));
  if (checked.some((r) => r.errors.length > 0)) return { error: "invalidRows" };

  const payload = checked.map((r) => ({
    name_en: r.nameEn,
    name_ar: r.nameAr,
    course_en: r.courseEn,
    course_ar: r.courseAr,
    score: r.score,
    issued_on: r.issuedOn,
  })) as unknown as Json;

  if (templateId && !z.uuid().safeParse(templateId).success) return { error: "generic" };
  const { data, error: rpcError } = await supabase.rpc("issue_bulk_certificates", {
    p_label: parsed.data.label,
    p_rows: payload,
    ...(templateId ? { p_template_id: templateId } : {}),
  });
  if (rpcError || !data || data.length === 0) {
    console.error("issueCertificateBatchAction failed", { code: rpcError?.code, message: rpcError?.message });
    return { error: "generic" };
  }
  revalidatePath("/[locale]/app", "layout");
  return { batchId: data[0].batch_id, count: data.length };
}

export interface DeleteBatchResult {
  error?: "signInRequired" | "notAdmin" | "invalid" | "labelMismatch" | "generic";
  deleted?: number;
}

/** Deletes a whole batch. The caller must repeat the batch label exactly; the database re-checks admin + label. */
export async function deleteCertificateBatchAction(batchId: string, confirmLabel: string): Promise<DeleteBatchResult> {
  const { supabase, error } = await requireAdmin();
  if (error) return { error };
  if (!z.uuid().safeParse(batchId).success || typeof confirmLabel !== "string" || confirmLabel.length > 200) return { error: "invalid" };

  const { data, error: rpcError } = await supabase.rpc("delete_certificate_batch", {
    p_batch_id: batchId,
    p_confirm_label: confirmLabel,
  });
  if (rpcError) {
    console.error("deleteCertificateBatchAction failed", { code: rpcError.code, message: rpcError.message });
    return { error: rpcError.message.includes("does not match") ? "labelMismatch" : "generic" };
  }
  revalidatePath("/[locale]/app", "layout");
  return { deleted: data ?? 0 };
}
