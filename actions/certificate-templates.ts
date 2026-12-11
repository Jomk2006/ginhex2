"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { parseDesign, type CertificateDesign } from "@/lib/certificates/design";
import type { Json } from "@/types/database.types";

export type TemplateError =
  | "signInRequired"
  | "notAdmin"
  | "fileMissing"
  | "fileTooLarge"
  | "badImage"
  | "imageTooBig"
  | "invalidDesign"
  | "nameMissing"
  | "notFound"
  | "isDefault"
  | "inUse"
  | "builtIn"
  | "generic";

const MAX_BYTES = 6 * 1024 * 1024;
const BUCKET = "certificate-templates";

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

/**
 * Upload the template artwork. The file is never stored as received: sharp decodes it (so only real
 * PNG/JPEG/WebP images pass), strips metadata, caps the size and re-encodes it as WebP.
 */
export async function uploadTemplateArtworkAction(
  formData: FormData,
): Promise<{ error?: TemplateError; url?: string; width?: number; height?: number }> {
  const { supabase, error } = await requireAdmin();
  if (error) return { error };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "fileMissing" };
  if (file.size > MAX_BYTES) return { error: "fileTooLarge" };

  try {
    const input = Buffer.from(await file.arrayBuffer());
    const img = sharp(input, { limitInputPixels: 40_000_000, failOn: "error" });
    const meta = await img.metadata();
    if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format) || !meta.width || !meta.height) return { error: "badImage" };
    if (meta.width < 600 || meta.height < 400 || meta.width > 8000 || meta.height > 8000 || meta.width * meta.height > 40_000_000) {
      return { error: "imageTooBig" };
    }

    const { data: out, info } = await img
      .rotate()
      .resize({ width: 3200, withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer({ resolveWithObject: true });

    const path = `${randomUUID()}.webp`;
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, out, { contentType: "image/webp", upsert: false });
    if (upErr) {
      console.error("uploadTemplateArtworkAction failed", upErr.message);
      return { error: "generic" };
    }
    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return { url: pub.publicUrl, width: info.width, height: info.height };
  } catch (e) {
    console.error("uploadTemplateArtworkAction decode failed", e instanceof Error ? e.message : e);
    return { error: "badImage" };
  }
}

const NameSchema = z.string().trim().min(1).max(80);

export async function saveCertificateTemplateAction(
  id: string | null,
  name: string,
  design: CertificateDesign,
): Promise<{ error?: TemplateError; id?: string }> {
  const { supabase, error } = await requireAdmin();
  if (error) return { error };

  const n = NameSchema.safeParse(name);
  if (!n.success) return { error: "nameMissing" };
  const checked = parseDesign(design);
  if (!checked) return { error: "invalidDesign" };
  if (id !== null && !z.uuid().safeParse(id).success) return { error: "notFound" };

  const payload = checked as unknown as Json;
  if (id) {
    const { data, error: e } = await supabase
      .from("certificate_templates")
      .update({ name: n.data, design_config: payload })
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (e || !data) {
      if (e) console.error("saveCertificateTemplateAction update failed", e.code);
      return { error: e ? "generic" : "notFound" };
    }
    revalidatePath("/[locale]/app", "layout");
    return { id: data.id };
  }

  const { data, error: e } = await supabase
    .from("certificate_templates")
    .insert({ name: n.data, design_config: payload, is_default: false })
    .select("id")
    .single();
  if (e || !data) {
    console.error("saveCertificateTemplateAction insert failed", e?.code);
    return { error: "generic" };
  }
  revalidatePath("/[locale]/app", "layout");
  return { id: data.id };
}

export async function setDefaultCertificateTemplateAction(id: string): Promise<{ error?: TemplateError }> {
  const { supabase, error } = await requireAdmin();
  if (error) return { error };
  if (!z.uuid().safeParse(id).success) return { error: "notFound" };
  const { error: e } = await supabase.rpc("set_default_certificate_template", { p_id: id });
  if (e) {
    console.error("setDefaultCertificateTemplateAction failed", e.code);
    return { error: "generic" };
  }
  revalidatePath("/[locale]/app", "layout");
  return {};
}

export async function deleteCertificateTemplateAction(id: string): Promise<{ error?: TemplateError }> {
  const { supabase, error } = await requireAdmin();
  if (error) return { error };
  if (!z.uuid().safeParse(id).success) return { error: "notFound" };

  const { data: row } = await supabase.from("certificate_templates").select("id, is_default, design_config").eq("id", id).maybeSingle();
  if (!row) return { error: "notFound" };
  if (row.is_default) return { error: "isDefault" };
  if (!parseDesign(row.design_config)) return { error: "builtIn" }; // the classic layout has no design: keep it

  const { error: e } = await supabase.from("certificate_templates").delete().eq("id", id);
  if (e) {
    // 23503 = certificates still point at it
    return { error: e.code === "23503" ? "inUse" : "generic" };
  }

  // Best effort: drop the uploaded artwork when no other template uses it.
  const art = parseDesign(row.design_config)?.artwork ?? "";
  const m = art.match(/\/certificate-templates\/([A-Za-z0-9._-]+)$/);
  if (m) {
    const { data: all } = await supabase.from("certificate_templates").select("design_config");
    const stillUsed = (all ?? []).some((t) => parseDesign(t.design_config)?.artwork === art);
    if (!stillUsed) await supabase.storage.from(BUCKET).remove([m[1]]);
  }
  revalidatePath("/[locale]/app", "layout");
  return {};
}
