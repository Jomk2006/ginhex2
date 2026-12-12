"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { clientEnv } from "@/lib/env";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  signInSchema,
  signUpSchema,
  resetPasswordSchema,
  updatePasswordSchema,
} from "@/lib/validation/auth";
import { ROLE_HOME_PATH } from "@/types/domain";
import { decodeJwtClaims } from "@/lib/auth/decode-claims";
import type { UserRole } from "@/types/domain";

export interface AuthActionState {
  error?: string;
  success?: string;
}

function localePrefix(formData: FormData) {
  const locale = String(formData.get("locale") ?? "en");
  return locale === "ar" ? "/ar" : "/en";
}

type EmailStatus = "none" | "unconfirmed" | "google" | "confirmed" | "unknown";

/** Server-only lookup (service role). Falls back to "unknown" so callers keep a generic message if it fails. */
async function emailStatus(email: string): Promise<EmailStatus> {
  try {
    const { data, error } = await createServiceRoleClient().rpc("auth_email_status", { p_email: email });
    if (error) {
      console.error("auth_email_status failed", { code: error.code });
      return "unknown";
    }
    return data === "none" || data === "unconfirmed" || data === "google" || data === "confirmed" ? data : "unknown";
  } catch (e) {
    console.error("auth_email_status unavailable", e instanceof Error ? e.message : e);
    return "unknown";
  }
}

/** Role comes from the profiles table (source of truth); the JWT claim is only a fallback. */
async function resolveRole(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string | undefined,
  accessToken: string | undefined
): Promise<UserRole> {
  if (userId) {
    const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (data?.role) return data.role;
  }
  return decodeJwtClaims(accessToken ?? "").user_role ?? "student";
}

/** Only same-site, same-locale relative paths are honored (blocks open redirects). */
function safeRedirectTarget(formData: FormData): string | null {
  const raw = String(formData.get("redirect_to") ?? "");
  const prefix = localePrefix(formData);
  if (!raw.startsWith(`${prefix}/`) || raw.startsWith("//") || raw.includes("\\") || raw.includes("://")) {
    return null;
  }
  return raw;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "invalidCredentials" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.session) {
    if (error?.status === 429 || error?.code === "over_request_rate_limit") return { error: "tooManyAttempts" };
    if (error?.code === "email_not_confirmed") return { error: "emailNotConfirmed" };
    // Tell the visitor exactly what is wrong (no account / not confirmed / Google-only / wrong password).
    switch (await emailStatus(parsed.data.email)) {
      case "none":
        return { error: "noAccount" };
      case "unconfirmed":
        return { error: "emailNotConfirmed" };
      case "google":
        return { error: "googleAccount" };
      case "confirmed":
        return { error: "wrongPassword" };
      default:
        return { error: "invalidCredentials" };
    }
  }

  const role = await resolveRole(supabase, data.user?.id, data.session.access_token);
  const target = safeRedirectTarget(formData);
  redirect(target ?? `${localePrefix(formData)}${ROLE_HOME_PATH[role]}`);
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    fullNameEn: formData.get("fullNameEn"),
    fullNameAr: formData.get("fullNameAr"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "generic" };
  }

  const supabase = await createClient();

  // Say clearly what's going on when the email is already known.
  const status = await emailStatus(parsed.data.email);
  if (status === "confirmed") return { error: "alreadyRegistered" };
  if (status === "google") return { error: "googleAccount" };
  if (status === "unconfirmed") {
    // Account exists but was never confirmed: send the confirmation link again.
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: parsed.data.email,
      options: { emailRedirectTo: `${clientEnv.NEXT_PUBLIC_SITE_URL}/auth/callback` },
    });
    if (resendError) {
      return { error: resendError.status === 429 ? "tooManyAttempts" : "generic" };
    }
    return { success: "confirmEmailResent" };
  }

  // full_name_en / full_name_ar are passed as user metadata — the existing
  // Postgres trigger (already live on the schema) reads this metadata to
  // populate the NOT NULL profiles.full_name_en/full_name_ar columns on
  // auth.users insert. This action does not write to profiles directly.
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name_en: parsed.data.fullNameEn,
        full_name_ar: parsed.data.fullNameAr,
      },
      emailRedirectTo: `${clientEnv.NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes("already")) return { error: "alreadyRegistered" };
    if (error.status === 429) return { error: "tooManyAttempts" };
    return { error: "generic" };
  }

  // If email confirmation is required, there is no session yet.
  if (!data.session) {
    return { success: "confirmEmail" };
  }

  const role = await resolveRole(supabase, data.user?.id, data.session.access_token);
  redirect(`${localePrefix(formData)}${ROLE_HOME_PATH[role]}`);
}

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { error: "generic" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${clientEnv.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${localePrefix(
      formData
    )}/update-password`,
  });

  // Deliberately do not reveal whether the email exists — same success
  // message either way to avoid account enumeration.
  if (error) {
    return { error: "generic" };
  }
  return { success: "resetEmailSent" };
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = updatePasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message === "passwordMismatch" ? "passwordMismatch" : "weakPassword" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { error: "generic" };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const role = await resolveRole(supabase, user?.id, session?.access_token);

  if (!user) {
    redirect(`${localePrefix(formData)}/sign-in`);
  }
  redirect(`${localePrefix(formData)}${ROLE_HOME_PATH[role]}`);
}

export async function signInWithGoogleAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "en");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${clientEnv.NEXT_PUBLIC_SITE_URL}/auth/callback?locale=${locale}`,
    },
  });

  if (error || !data.url) {
    redirect(`${localePrefix(formData)}/sign-in?error=oauth`);
  }
  redirect(data.url);
}

export async function signOutAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`${localePrefix(formData)}/sign-in`);
}
