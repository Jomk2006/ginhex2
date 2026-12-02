import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { buildPageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/marketing/legal-page";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isAr = locale === "ar";
  return buildPageMetadata({
    locale,
    path: "/privacy",
    title: isAr ? "سياسة الخصوصية | GENHEX" : "Privacy Policy | GENHEX",
    description: isAr ? "إيه البيانات اللي بنجمعها وليه وإزاي بنحميها." : "What data we collect, why, and how we protect it.",
  });
}

export default async function PrivacyPage() {
  const isAr = (await getLocale()) === "ar";
  return isAr ? (
    <LegalPage
      title="سياسة الخصوصية"
      updated="آخر تحديث: ديسمبر 2026"
      intro="GENHEX منصة تعليمية مجانية. هنا بنشرح بالبساطة إيه البيانات اللي بنجمعها، وبنستخدمها في إيه، ومين بيشاركها معانا تقنيًا."
      sections={[
        {
          title: "البيانات اللي بنجمعها",
          body: [
            "بيانات الحساب: اسمك بالعربي والإنجليزي، بريدك الإلكتروني، وكلمة المرور (محفوظة مشفّرة ولا نقدر نشوفها).",
            "بيانات التعلّم: تسجيلك في الدورات، تقدّمك في الدروس، نتايج الامتحانات، الحضور، والشهادات اللي حصلت عليها.",
            "اختياري: رابط صورتك الشخصية لو أضفته. وممكن نخزّن ملفات رفعتها على المنصة.",
            "بيانات تقنية: سجلات أمان وتشغيل (مثل محاولات الدخول وسجل إجراءات الإدارة) لحماية المنصة.",
          ],
        },
        {
          title: "بنستخدمها في إيه",
          body: [
            "لتشغيل حسابك، وتتبّع تقدّمك، وإصدار شهادات يمكن التحقق منها، وإرسال رسائل لازمة للحساب (تأكيد البريد، استعادة كلمة المرور).",
            "الشهادة صفحتها العامة بتعرض اسمك واسم الدورة وتاريخ الإتمام ورقم الشهادة فقط، لأي حد معاه الرابط أو كود QR.",
            "على فيديوهات الدروس بنعرض كود تعريف صغير باسم حسابك كعلامة مائية لردع إعادة النشر.",
            "مش بنبيع بياناتك ولا بنستخدمها في إعلانات.",
          ],
        },
        {
          title: "مين بيعالج البيانات",
          body: [
            "بنستخدم خدمات استضافة وقاعدة بيانات وبريد إلكتروني من أطراف تقنية (Supabase للبيانات والحسابات، Vercel للاستضافة، ومزوّد بريد لإرسال الرسائل). دول بيعالجوا البيانات لتشغيل المنصة فقط.",
            "الفيديوهات ممكن تكون مستضافة على خدمات خارجية (مثل Google Drive أو YouTube) وبتخضع لسياساتها.",
          ],
        },
        {
          title: "الاحتفاظ بالبيانات وحقوقك",
          body: [
            "بنحتفظ ببياناتك طول ما حسابك موجود، والشهادات بتفضل قابلة للتحقق إلا لو تم إلغاؤها.",
            "تقدر تعدّل اسمك وصورتك من صفحة الملف الشخصي. ولطلب حذف حسابك أو تصحيح بيانات أو نسخة منها، تواصل معانا بالطريقة المذكورة تحت.",
          ],
        },
        {
          title: "الأمان",
          body: [
            "بنطبّق ضوابط وصول على مستوى قاعدة البيانات، واتصال مشفّر، وسجلات مراجعة. ومع ذلك مفيش نظام آمن 100%، ولو لقيت مشكلة أمنية بلّغنا.",
          ],
        },
        {
          title: "تواصل معنا",
          body: ["لأي سؤال عن الخصوصية تواصل معانا عبر واتساب أو الروابط الموجودة في أسفل الموقع."],
        },
      ]}
    />
  ) : (
    <LegalPage
      title="Privacy Policy"
      updated="Last updated: December 2026"
      intro="GENHEX is a free learning platform. This page explains in plain language what data we collect, what we use it for, and who processes it technically."
      sections={[
        {
          title: "What we collect",
          body: [
            "Account data: your name in Arabic and English, your email address, and your password (stored hashed; we cannot read it).",
            "Learning data: course enrolments, lesson progress, exam results, attendance, and certificates you earned.",
            "Optional: a link to your profile picture if you add one, and files you upload to the platform.",
            "Technical data: security and operational logs (such as sign-in attempts and admin action history) to protect the platform.",
          ],
        },
        {
          title: "How we use it",
          body: [
            "To run your account, track progress, issue verifiable certificates, and send messages the account needs (email confirmation, password reset).",
            "A certificate's public page shows only your name, the course, the completion date and the certificate number, to anyone with the link or QR code.",
            "On lesson videos we overlay a small identifier tied to your account as a watermark to deter re-sharing.",
            "We do not sell your data and do not use it for advertising.",
          ],
        },
        {
          title: "Who processes it",
          body: [
            "We rely on hosting, database and email providers (Supabase for data and accounts, Vercel for hosting, and an email delivery provider). They process data only to run the platform.",
            "Lesson videos may be hosted by third parties (such as Google Drive or YouTube) and are subject to their policies.",
          ],
        },
        {
          title: "Retention and your rights",
          body: [
            "We keep your data while your account exists. Certificates stay verifiable unless revoked.",
            "You can edit your name and picture on your profile page. To ask for deletion, correction or a copy of your data, contact us as described below.",
          ],
        },
        {
          title: "Security",
          body: [
            "We use database-level access controls, encrypted connections and audit logs. No system is perfectly secure; if you find a security issue, please tell us.",
          ],
        },
        {
          title: "Contact",
          body: ["For privacy questions, reach us via WhatsApp or the links in the site footer."],
        },
      ]}
    />
  );
}
