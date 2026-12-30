"use client";

import { ChevronDown, CodeXml, Pencil, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { SellerButton } from "@/components/seller-ui";
import { getPathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * "Edit website" opens Drag & Drop; the arrow beside it lists the other ways
 * (owner, 2026-12-30). Plain links to the whole address: the router would show
 * an editor opened earlier as it was left, with an older draft.
 */
export function EditWebsiteButton({ storeId, aiHref, codeHref }: { storeId: string; aiHref: string | null; codeHref: string | null }) {
  const t = useTranslations("websiteOverview");
  const locale = useLocale();
  const address = (href: string) => getPathname({ href, locale });
  const more = [
    ...(aiHref ? [{ href: aiHref, icon: Sparkles, label: t("editWithAi") }] : []),
    ...(codeHref ? [{ href: codeHref, icon: CodeXml, label: t("editCode") }] : []),
  ];

  return (
    <div className="flex">
      <SellerButton asChild variant="solid" className={cn("h-(--s-h-field) flex-1", more.length > 0 && "rounded-e-none pe-4")}>
        <a href={address(`/stores/${encodeURIComponent(storeId)}/editor`)}>
          <Pencil aria-hidden />
          {t("edit")}
        </a>
      </SellerButton>
      {more.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SellerButton variant="solid" aria-label={t("editMore")} title={t("editMore")} className="h-(--s-h-field) rounded-s-none border-s border-(--s-solid-fg)/25 ps-3 pe-3.5">
              <ChevronDown aria-hidden />
            </SellerButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            {more.map(({ href, icon: Icon, label }) => (
              <DropdownMenuItem key={href} asChild className="min-h-10 cursor-pointer">
                <a href={address(href)}>
                  <Icon aria-hidden />
                  {label}
                </a>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
