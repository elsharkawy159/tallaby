"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { FileSpreadsheet, LayoutDashboard, Package, Truck, Users } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";

import { stripLocale } from "@/i18n/config";

export function MobileNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-white md:hidden dark:bg-gray-950">
      {/* The links are in the static shell; only the active highlight waits
          for the URL (usePathname is request data in a prerender). */}
      <Suspense fallback={<MobileNavLinks pathname={null} />}>
        <ActiveMobileNavLinks />
      </Suspense>
    </nav>
  );
}

function ActiveMobileNavLinks() {
  // The browser path, without the internal `[locale]` segment a prerender sees.
  return <MobileNavLinks pathname={stripLocale(usePathname())} />;
}

function MobileNavLinks({ pathname }: { pathname: string | null }) {
  const t = useTranslations("nav");

  const links = [
    { title: t("dashboard"), href: "/", icon: LayoutDashboard },
    { title: t("orders"), href: "/orders", icon: Package },
    { title: t("batches"), href: "/batches", icon: FileSpreadsheet },
    { title: t("riders"), href: "/riders", icon: Users },
    { title: t("providers"), href: "/providers", icon: Truck },
  ];

  return (
    <>
      {links.map((link) => {
        const isActive =
          pathname !== null &&
          (link.href === "/" ? pathname === "/" : pathname.startsWith(link.href));

        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 py-2 text-xs text-gray-600 dark:text-gray-400",
              isActive && "text-primary dark:text-primary"
            )}
          >
            <link.icon className="size-5" />
            {link.title}
          </Link>
        );
      })}
    </>
  );
}
