"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { deleteCertificateTemplateAction, setDefaultCertificateTemplateAction, type TemplateError } from "@/actions/certificate-templates";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

const ERR: Partial<Record<TemplateError, { ar: string; en: string }>> = {
  isDefault: { ar: "ده القالب الافتراضي، اختار قالب افتراضي تاني الأول.", en: "This is the default template. Make another one default first." },
  inUse: { ar: "فيه شهادات مصدرة بالقالب ده فمينفعش يتحذف.", en: "Certificates were issued with this template, so it can't be deleted." },
  builtIn: { ar: "القالب الأساسي لا يُحذف.", en: "The built-in template can't be deleted." },
};

export function TemplateCardActions({ id, isDefault, editable }: { id: string; isDefault: boolean; editable: boolean }) {
  const isAr = useLocale() === "ar";
  const L = (o: { ar: string; en: string }) => (isAr ? o.ar : o.en);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function run(fn: () => Promise<{ error?: TemplateError }>) {
    setMsg(null);
    start(async () => {
      const res = await fn();
      if (res.error) setMsg(L(ERR[res.error] ?? { ar: "حصل خطأ. حاول مرة أخرى.", en: "Something went wrong. Try again." }));
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {editable && (
          <Button asChild size="sm" variant="outline">
            <Link href={`/app/admin/certificates/templates/${id}`}>{L({ ar: "تعديل", en: "Edit" })}</Link>
          </Button>
        )}
        {editable && (
          <Button asChild size="sm" variant="outline">
            <Link href={`/app/admin/certificates/templates/new?from=${id}`}>{L({ ar: "نسخ", en: "Duplicate" })}</Link>
          </Button>
        )}
        {!isDefault && (
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => run(() => setDefaultCertificateTemplateAction(id))}>
            {L({ ar: "اجعله الافتراضي", en: "Make default" })}
          </Button>
        )}
        {editable && !isDefault && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              if (window.confirm(L({ ar: "حذف القالب نهائيًا؟", en: "Delete this template permanently?" }))) run(() => deleteCertificateTemplateAction(id));
            }}
          >
            {L({ ar: "حذف", en: "Delete" })}
          </Button>
        )}
      </div>
      {msg && <p role="alert" className="text-xs text-destructive">{msg}</p>}
    </div>
  );
}
