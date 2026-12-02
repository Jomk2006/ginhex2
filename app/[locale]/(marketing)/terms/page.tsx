import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { buildPageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/marketing/legal-page";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isAr = locale === "ar";
  return buildPageMetadata({
    locale,
    path: "/terms",
    title: isAr ? "شروط الاستخدام | GENHEX" : "Terms of Use | GENHEX",
    description: isAr ? "قواعد استخدام منصة GENHEX." : "The rules for using GENHEX.",
  });
}

export default async function TermsPage() {
  const isAr = (await getLocale()) === "ar";
  return isAr ? (
    <LegalPage
      title="شروط الاستخدام"
      updated="آخر تحديث: ديسمبر 2026"
      intro="باستخدامك GENHEX بتوافق على الشروط دي. لو مش موافق، من فضلك متستخدمش المنصة."
      sections={[
        {
          title: "الحساب",
          body: ["لازم تدخل بيانات صحيحة، وتحافظ على سرّية كلمة المرور، وانت مسؤول عن النشاط على حسابك. حساب واحد لكل شخص."],
        },
        {
          title: "محتوى الدورات",
          body: [
            "المحتوى (فيديوهات، مواد، امتحانات) للاستخدام التعليمي الشخصي فقط. ممنوع تسجيله أو نسخه أو إعادة نشره أو مشاركة حسابك مع غيرك.",
            "فيديوهات الدروس عليها علامة مائية باسم حسابك، وأي تسريب ممكن يتتبّع لحسابك.",
          ],
        },
        {
          title: "الامتحانات والشهادات",
          body: [
            "الامتحانات لازم تتحل بشكل فردي ومن غير غش. الشهادة بتصدر بعد إتمام متطلبات الدورة.",
            "نحتفظ بحق إلغاء أي شهادة اتحصل عليها بشكل غير سليم، وصفحة التحقق بتوضّح حالتها (سارية أو ملغاة).",
          ],
        },
        {
          title: "السلوك المقبول",
          body: ["ممنوع محاولة اختراق المنصة، أو الإساءة للآخرين، أو رفع محتوى مخالف أو ضار. نقدر نوقف أو نحذف الحسابات المخالفة."],
        },
        {
          title: "إخلاء المسؤولية",
          body: [
            "المنصة مجانية ومقدّمة كما هي، من غير ضمان إن الخدمة هتكون متاحة دايمًا أو خالية من الأخطاء. الشهادات دليل على إتمام دورة على GENHEX وليست اعتمادًا أكاديميًا رسميًا.",
          ],
        },
        {
          title: "التعديلات والتواصل",
          body: ["ممكن نحدّث الشروط ونعرض تاريخ آخر تحديث هنا. للتواصل استخدم الروابط أسفل الموقع. راجع أيضًا سياسة الخصوصية."],
        },
      ]}
    />
  ) : (
    <LegalPage
      title="Terms of Use"
      updated="Last updated: December 2026"
      intro="By using GENHEX you agree to these terms. If you do not agree, please do not use the platform."
      sections={[
        {
          title: "Your account",
          body: ["Provide accurate information, keep your password private, and you are responsible for activity on your account. One account per person."],
        },
        {
          title: "Course content",
          body: [
            "Course content (videos, materials, exams) is for your personal learning only. Do not record, copy, redistribute it or share your account.",
            "Lesson videos carry a watermark tied to your account, so a leak can be traced back to it.",
          ],
        },
        {
          title: "Exams and certificates",
          body: [
            "Exams must be taken individually and without cheating. A certificate is issued after you complete a course's requirements.",
            "We may revoke a certificate that was obtained improperly; the verification page shows whether it is active or revoked.",
          ],
        },
        {
          title: "Acceptable use",
          body: ["Do not attempt to break into the platform, abuse others, or upload unlawful or harmful content. We may suspend or remove accounts that do."],
        },
        {
          title: "Disclaimer",
          body: [
            "The platform is free and provided as is, with no guarantee that it will always be available or error-free. A certificate shows completion of a GENHEX course; it is not an official academic accreditation.",
          ],
        },
        {
          title: "Changes and contact",
          body: ["We may update these terms and will show the last-updated date here. Reach us via the links in the footer. See also the Privacy Policy."],
        },
      ]}
    />
  );
}
