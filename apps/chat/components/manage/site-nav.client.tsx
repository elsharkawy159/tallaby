"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, CreditCard, LayoutDashboard, MessagesSquare, Package, Palette, Settings } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";

const PAGES = [
  { key: "home", path: "", icon: LayoutDashboard },
  { key: "chats", path: "/chats", icon: MessagesSquare },
  { key: "knowledge", path: "/knowledge", icon: BookOpen },
  { key: "products", path: "/products", icon: Package },
  { key: "look", path: "/look", icon: Palette },
  { key: "settings", path: "/settings", icon: Settings },
  // Of the whole account, so its page is outside the website's.
  { key: "plan", path: null, icon: CreditCard },
] as const;

export function SiteNav({ siteId }: { siteId: string }) {
  const t = useTranslations("manage.nav");
  const at = usePathname();
  const root = `/sites/${siteId}`;
  const list = useRef<HTMLUListElement>(null);
  // On a phone the row is wider than the screen.
  useEffect(() => {
    list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [at]);
  return (
    <nav aria-label={t("label")} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul ref={list} className="flex w-max gap-1">
        {PAGES.map(({ key, path, icon: Icon }) => {
          const here = path ? at.startsWith(root + path) : path === "" && at === root;
          return (
            <li key={key}>
              <Link href={path === null ? "/plan" : root + path} aria-current={here ? "page" : undefined} className={cn("flex min-h-11 items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold whitespace-nowrap [&_svg]:size-4", here ? "bg-(--s-solid) text-(--s-solid-fg)" : "text-(--s-muted) hover:bg-(--s-hover) hover:text-(--s-ink)")}>
                <Icon aria-hidden />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
