import { getLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/shared/logo";
import { LinkedinIcon, InstagramIcon, FacebookIcon, WhatsappIcon } from "@/components/shared/social-icons";

const SOCIAL_LINKS = [
  { name: "LinkedIn", href: "https://www.linkedin.com/in/gen-hex-0158bb431/", Icon: LinkedinIcon },
  { name: "Instagram", href: "https://www.instagram.com/gen_hex0", Icon: InstagramIcon },
  { name: "Facebook", href: "https://www.facebook.com/profile.php?id=61593995577602", Icon: FacebookIcon },
  { name: "WhatsApp", href: "https://wa.me/201149078874", Icon: WhatsappIcon },
];

const linkClass =
  "rounded-sm text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00B6BF]";

export async function MarketingFooter({ signedIn = false }: { signedIn?: boolean }) {
  const locale = await getLocale();
  const isAr = locale === "ar";

  const t = {
    about: isAr
      ? "منصة تعليمية مجانية لتعلّم المهارات التقنية، باختبارات وشهادات يمكن التحقق منها."
      : "A free learning platform for tech skills, with exams and verifiable certificates.",
    explore: isAr ? "استكشف" : "Explore",
    courses: isAr ? "الدورات" : "Courses",
    aboutLink: isAr ? "من نحن" : "About",
    privacy: isAr ? "سياسة الخصوصية" : "Privacy",
    terms: isAr ? "شروط الاستخدام" : "Terms",
    signIn: isAr ? "تسجيل الدخول" : "Sign in",
    connect: isAr ? "تواصل معنا" : "Connect",
    rights: isAr ? "جميع الحقوق محفوظة." : "All rights reserved.",
    tagline: isAr ? "تعلّم. وأثبت مستواك. ابنِ القادم." : "Learn it. Prove it. Build what's next.",
  };

  return (
    <footer className="border-t border-border bg-canvas">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.6fr_1fr_1fr]">
        <div className="flex flex-col items-start gap-4">
          <Link href="/" aria-label="GENHEX">
            <Logo height={40} />
          </Link>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{t.about}</p>
        </div>

        <nav aria-label={t.explore} className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-foreground">{t.explore}</h2>
          <Link href="/courses" className={linkClass}>
            {t.courses}
          </Link>
          <Link href="/about" className={linkClass}>
            {t.aboutLink}
          </Link>
          <Link href="/privacy" className={linkClass}>
            {t.privacy}
          </Link>
          <Link href="/terms" className={linkClass}>
            {t.terms}
          </Link>
          {signedIn ? null : (
            <Link href="/sign-in" className={linkClass}>
              {t.signIn}
            </Link>
          )}
        </nav>

        <div className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-foreground">{t.connect}</h2>
          <ul className="flex flex-col gap-3">
            {SOCIAL_LINKS.map(({ name, href, Icon }) => (
              <li key={name}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${linkClass} inline-flex items-center gap-2.5`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span dir="ltr">{name}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-border/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>
            © {new Date().getFullYear()} GENHEX. {t.rights}
          </p>
          <p className="font-medium text-foreground">{t.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
