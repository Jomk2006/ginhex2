"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { deleteCertificateBatchAction } from "@/actions/certificate-batches";
import { Button } from "@/components/ui/button";

/** Three explicit confirmations: intent -> consequences -> type the batch name. */
export function BatchDeleteButton({ id, label, count }: { id: string; label: string; count: number }) {
  const isAr = useLocale() === "ar";
  const L = (ar: string, en: string) => (isAr ? ar : en);
  const router = useRouter();
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function close() {
    setStep(0);
    setTyped("");
    setMsg(null);
  }

  function remove() {
    setMsg(null);
    start(async () => {
      const res = await deleteCertificateBatchAction(id, typed);
      if (res.error) {
        setMsg(
          res.error === "labelMismatch"
            ? L("الاسم مش مطابق.", "The name doesn't match.")
            : L("حصل خطأ. حاول مرة أخرى.", "Something went wrong. Try again."),
        );
        return;
      }
      close();
      router.refresh();
    });
  }

  if (step === 0) {
    return (
      <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => setStep(1)}>
        {L("مسح الدفعة", "Delete batch")}
      </Button>
    );
  }

  return (
    <div role="alertdialog" aria-label={L("تأكيد مسح الدفعة", "Confirm batch deletion")} className="flex w-full flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs">
      {step === 1 && (
        <>
          <p className="font-medium">
            {L(`عايز تمسح دفعة «${label}» (${count} شهادة)؟`, `Delete the batch “${label}” (${count} certificates)?`)}
          </p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setStep(2)}>{L("أيوه، كمّل", "Yes, continue")}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={close}>{L("إلغاء", "Cancel")}</Button>
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <p>
            {L(
              `هتتمسح ${count} شهادة نهائيًا، وروابط/QR التحقق بتاعتها هتبطّل تشتغل. مفيش رجوع.`,
              `${count} certificates will be permanently deleted and their verification links/QR codes will stop working. This can't be undone.`,
            )}
          </p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setStep(3)}>{L("فاهم، كمّل", "I understand, continue")}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={close}>{L("إلغاء", "Cancel")}</Button>
          </div>
        </>
      )}
      {step === 3 && (
        <>
          <label className="flex flex-col gap-1">
            <span>{L("للتأكيد النهائي اكتب اسم الدفعة بالظبط:", "Final check: type the batch name exactly:")} <bdi className="font-semibold">{label}</bdi></span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              dir="auto"
              autoComplete="off"
              className="h-9 rounded-md border border-border bg-background px-2 text-sm"
            />
          </label>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="destructive" disabled={pending || typed !== label} onClick={remove}>
              {pending ? L("جارٍ المسح…", "Deleting…") : L("امسح نهائيًا", "Delete permanently")}
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={close}>{L("إلغاء", "Cancel")}</Button>
          </div>
        </>
      )}
      {msg && <p role="alert" className="text-destructive">{msg}</p>}
    </div>
  );
}
