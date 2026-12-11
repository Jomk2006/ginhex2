import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCertificateTemplates, sampleQrSvg } from "@/lib/data/certificate-templates";
import { sampleSheetProps } from "@/lib/certificates/sample";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { TemplateCardActions } from "@/components/certificates/template-card-actions";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export default async function CertificateTemplatesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const isAr = locale === "ar";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/sign-in`);
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (!profile || profile.role !== "admin") redirect(profile ? `/${locale}/app/${profile.role}` : `/${locale}/sign-in`);

  const templates = await getCertificateTemplates().catch((e) => {
    console.error("CertificateTemplatesPage failed", e);
    return null;
  });
  const qrSvg = await sampleQrSvg();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={isAr ? "قوالب الشهادات" : "Certificate templates"}
        description={
          isAr
            ? "اختار القالب وقت إصدار الشهادات، أو ارفع تيمبلت جديد واظبط الخط واللون وأماكن البيانات."
            : "Pick a template when you issue certificates, or upload a new one and set its fonts, colours and field positions."
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/app/admin/certificates">{isAr ? "الشهادات" : "Certificates"}</Link>
            </Button>
            <Button asChild>
              <Link href="/app/admin/certificates/templates/new">{isAr ? "قالب جديد" : "New template"}</Link>
            </Button>
          </>
        }
      />
      {templates === null && <p role="alert" className="text-destructive">{isAr ? "تعذّر تحميل القوالب. حدّث الصفحة." : "Couldn't load the templates. Refresh the page."}</p>}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {templates?.map((t) => (
          <li key={t.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-xs">
            <div className="overflow-hidden rounded-lg border border-border">
              <CertificateSheet {...sampleSheetProps(isAr, qrSvg)} design={t.design} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 truncate font-semibold"><bdi>{t.name}</bdi></p>
              {t.isDefault && <Badge>{isAr ? "الافتراضي" : "Default"}</Badge>}
            </div>
            <TemplateCardActions id={t.id} isDefault={t.isDefault} editable={t.design !== null} />
          </li>
        ))}
      </ul>
    </div>
  );
}
