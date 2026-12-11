import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseDesign } from "@/lib/certificates/design";
import { TemplateEditor } from "@/components/certificates/template-editor";
import { PageHeader } from "@/components/ui/page-header";

export default async function NewCertificateTemplatePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { locale } = await params;
  const { from } = await searchParams;
  const isAr = locale === "ar";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/sign-in`);
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (!profile || profile.role !== "admin") redirect(profile ? `/${locale}/app/${profile.role}` : `/${locale}/sign-in`);

  let name = "";
  let design = null;
  if (from && /^[0-9a-f-]{36}$/i.test(from)) {
    const { data } = await supabase.from("certificate_templates").select("name, design_config").eq("id", from).maybeSingle();
    design = data ? parseDesign(data.design_config) : null;
    if (design && data) name = `${data.name} ${isAr ? "(نسخة)" : "(copy)"}`;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={isAr ? "قالب شهادة جديد" : "New certificate template"} />
      <TemplateEditor templateId={null} initialName={name} initialDesign={design} />
    </div>
  );
}
