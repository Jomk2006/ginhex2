"use server";

import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import type { FormFieldSchema } from "@/types/domain";

export interface SubmitFormActionState {
  error?: string;
  success?: boolean;
}

/**
 * Generic form_submissions writer, driven by forms.field_schema. Used for
 * application-gated course enrollment today; the same action works for any
 * `forms` row since the schema is fully data-driven.
 *
 * This does NOT create an `enrollments` row — application-gated enrollment
 * only happens after an admin approves the submission (see schema design
 * §6.3 — the `validate_application_enrollment` trigger requires an
 * *approved* source_submission_id). That approval workflow is a later
 * phase; this action only gets the submission into the review queue.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LEN: Record<FormFieldSchema["type"], number> = { text: 300, email: 254, tel: 40, textarea: 4000, select: 200 };

/**
 * The form definition (open/closed, account requirement, field schema) is loaded from the
 * database here. Nothing about it is taken from the browser, so a client can't re-open a
 * closed form, skip the sign-in requirement, or submit fields the form doesn't define.
 */
export async function submitFormAction(formId: string, formData: FormData): Promise<SubmitFormActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: form } = await supabase
    .from("forms")
    .select("id, is_open, requires_account, field_schema")
    .eq("id", formId)
    .maybeSingle();
  if (!form || !form.is_open) return { error: "formClosed" };

  if (form.requires_account && !user) {
    return { error: "signInRequired" };
  }

  const guestEmail = String(formData.get("guest_email") ?? "").trim();
  if (!form.requires_account && !user) {
    if (!guestEmail) return { error: "emailRequired" };
    if (!EMAIL_RE.test(guestEmail) || guestEmail.length > 254) return { error: "invalidField" };
  }

  const fieldSchema = (Array.isArray(form.field_schema) ? form.field_schema : []) as unknown as FormFieldSchema[];
  const data: Record<string, Json> = {};
  for (const field of fieldSchema) {
    const raw = formData.get(field.name);
    const value = raw == null ? "" : String(raw).trim();
    if (!value) {
      if (field.required) return { error: "missingRequiredField" };
      data[field.name] = null;
      continue;
    }
    if (value.length > (MAX_LEN[field.type] ?? 300)) return { error: "invalidField" };
    if (field.type === "email" && !EMAIL_RE.test(value)) return { error: "invalidField" };
    if (field.type === "select" && !(field.options ?? []).some((o) => o.value === value)) {
      return { error: "invalidField" };
    }
    data[field.name] = value;
  }

  const { error } = await supabase.from("form_submissions").insert({
    form_id: form.id,
    submitted_by: user?.id ?? null,
    guest_email: user ? null : guestEmail || null,
    data,
  });

  if (error) {
    return { error: "generic" };
  }

  return { success: true };
}
