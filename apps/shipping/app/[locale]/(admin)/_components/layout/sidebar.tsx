"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { FileSpreadsheet, LayoutDashboard, Package, Truck, Users } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";

import { stripLocale } from "@/i18n/config";

export function Sidebar() {
  const tCommon = useTranslations("common");

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-e border-border bg-white md:flex dark:bg-gray-950">
      <div className="flex h-16 items-center gap-2 px-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Truck className="size-4" />
        </div>
        <span className="font-semibold">{tCommon("appName")}</span>
      </div>
      {/* The links are in the static shell; only the active highlight waits
          for the URL (usePathname is request data in a prerender). */}
      <Suspense fallback={<SidebarLinks pathname={null} />}>
        <ActiveSidebarLinks />
      </Suspense>
    </aside>
  );
}

function ActiveSidebarLinks() {
  // The browser path, without the internal `[locale]` segment a prerender sees.
  return <SidebarLinks pathname={stripLocale(usePathname())} />;
}

function SidebarLinks({ pathname }: { pathname: string | null }) {
  const t = useTranslations("nav");

  const links = [
    { title: t("dashboard"), href: "/", icon: LayoutDashboard },
    { title: t("shippingOrders"), href: "/orders", icon: Package },
    { title: t("batches"), href: "/batches", icon: FileSpreadsheet },
    { title: t("riders"), href: "/riders", icon: Users },
    { title: t("providers"), href: "/providers", icon: Truck },
  ];

  return (
    <nav className="flex flex-col gap-1 p-3">
      {links.map((link) => {
        const isActive =
          pathname !== null &&
          (link.href === "/" ? pathname === "/" : pathname.startsWith(link.href));

        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-800",
              isActive && "bg-gray-100 font-medium dark:bg-gray-800"
            )}
          >
            <link.icon className="size-4 shrink-0 text-gray-600 dark:text-gray-400" />
            {link.title}
          </Link>
        );
      })}
    </nav>
  );
}
