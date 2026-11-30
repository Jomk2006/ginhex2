"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Logo } from "@/components/shared/logo";
import { LocaleSwitcher } from "@/components/shared/locale-switcher";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { AccountMenu } from "@/components/shared/account-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Theme } from "@/lib/theme";
import type { UserRole } from "@/types/domain";

interface AccountInfo {
  displayName: string;
  email: string;
  role: UserRole;
  genhexId: string;
  avatarUrl: string | null;
}

export function MarketingNav({ theme, account }: { theme: Theme; account: AccountInfo | null }) {
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const locale = useLocale();
  const isAr = locale === "ar";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Only the homepage has a forced-dark hero directly beneath the nav —
  // every other marketing page (courses, course detail, apply) uses the
  // normal theme-aware background, so the nav must stay theme-aware there
  // even before scrolling, or its text would render invisible.
  const isHomepage = pathname === "/";
  const onDarkHero = isHomepage && !scrolled;

  const navLinkClass = cn(
    "rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
    onDarkHero ? "text-white/70 hover:text-white" : "text-muted-foreground hover:text-foreground"
  );

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,box-shadow] duration-300",
        scrolled
          ? "border-b border-border bg-background/75 shadow-sm backdrop-blur-xl backdrop-saturate-150"
          : "border-b border-transparent bg-transparent"
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6">
        <Link href="/">
          <Logo height={40} onDark={onDarkHero} />
        </Link>
        <div className="flex items-center gap-2">
          <nav className="me-2 hidden items-center gap-1 sm:flex">
            <Link href="/courses" className={navLinkClass}>
              {isAr ? "الدورات" : "Courses"}
            </Link>
            <Link href="/about" className={navLinkClass}>
              {isAr ? "من نحن" : "About"}
            </Link>
          </nav>
          <LocaleSwitcher />
          <ThemeToggle current={theme} />
          {account ? (
            <AccountMenu
              displayName={account.displayName}
              email={account.email}
              role={account.role}
              genhexId={account.genhexId}
              avatarUrl={account.avatarUrl}
              onDark={onDarkHero}
            />
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link href="/sign-in">{isAr ? "تسجيل الدخول" : "Sign in"}</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
