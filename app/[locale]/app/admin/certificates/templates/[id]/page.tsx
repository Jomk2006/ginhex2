import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseDesign } from "@/lib/certificates/design";
import { TemplateEditor } from "@/components/certificates/template-editor";
import { PageHeader } from "@/components/ui/page-header";

export default async function EditCertificateTemplatePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const isAr = locale === "ar";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/sign-in`);
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (!profile || profile.role !== "admin") redirect(profile ? `/${locale}/app/${profile.role}` : `/${locale}/sign-in`);

  const { data } = await supabase.from("certificate_templates").select("id, name, design_config").eq("id", id).maybeSingle();
  const design = data ? parseDesign(data.design_config) : null;
  if (!data || !design) notFound();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={isAr ? "تعديل قالب الشهادة" : "Edit certificate template"} />
      <TemplateEditor templateId={data.id} initialName={data.name} initialDesign={design} />
    </div>
  );
}
