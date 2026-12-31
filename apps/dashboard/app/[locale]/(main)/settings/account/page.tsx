import { Suspense } from "react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ChevronRight, CreditCard, ReceiptText, Store, UserX, type LucideIcon } from "lucide-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { effectivePlanId } from "@workspace/lib/billing";
import { getPartnerContact } from "@workspace/lib/partners/server";
import { PlanBadge } from "@/components/dashboard/plan-badge";
import { PageContainer, PageHeader, SellerCard } from "@/components/seller-ui";
import { StoreLogo } from "@/components/stores/store-logo.client";
import { Link } from "@/i18n/navigation";
import { loadSeller, requireSeller } from "@/lib/auth/require-seller.server";
import { getSessionUser } from "@/lib/auth/session.server";
import { cn } from "@/lib/utils";
import { PartnerContactSwitch } from "./partner-contact.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("accountPage");
  return { title: t("title") };
}

/**
 * Settings › Profile & account (owner, 2026-12-30), from the header's account
 * menu: who is signed in, their plan, and the account's own pages. Delete
 * account is here since it left the menu (Google Play needs it in the app, F-140).
 */
export default function AccountPage() {
  const t = useTranslations("accountPage");
  const tNav = useTranslations("nav");
  const tBilling = useTranslations("billing");
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <SellerCard className="p-5">
        <Suspense fallback={<Skeleton className="h-16 w-full max-w-sm rounded-xl" />}>
          <AccountIdentity />
        </Suspense>
      </SellerCard>
      {/* Few merchants came from a partner, so nothing holds its place. */}
      <Suspense>
        <PartnerContact />
      </Suspense>
      <SellerCard className="overflow-hidden p-2">
        <AccountLink href="/settings/plan" icon={CreditCard} title={tNav("planUsage")} description={t("planLine")} />
        <AccountLink href="/settings/billing" icon={ReceiptText} title={tBilling("title")} description={t("billingLine")} />
        <AccountLink href="/stores" icon={Store} title={tNav("manageStores")} description={t("storesLine")} />
        <AccountLink href="/settings/account/delete" icon={UserX} title={tNav("deleteAccount")} description={t("deleteLine")} danger />
      </SellerCard>
    </PageContainer>
  );
}

/** Only for a merchant a partner brought (F-202d). */
async function PartnerContact() {
  const { userId } = await requireSeller();
  const contact = await getPartnerContact(userId);
  return contact && <PartnerContactSwitch allowed={contact.allowed} />;
}

async function AccountIdentity() {
  const { userId } = await requireSeller();
  const [seller, user] = await Promise.all([loadSeller(userId), getSessionUser()]);
  const name = seller?.businessName || user?.email || "";
  return (
    <div className="flex items-center gap-4">
      <StoreLogo name={name} logoUrl={seller?.logoUrl} className="size-16 rounded-full *:rounded-full" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <b className="truncate text-base font-bold text-(--s-ink)">{name}</b>
          <PlanBadge plan={seller ? effectivePlanId(seller) : "free"} />
        </div>
        {user?.email && (
          <p className="truncate text-[13px] text-(--s-subtle)">
            <bdi>{user.email}</bdi>
          </p>
        )}
      </div>
    </div>
  );
}

function AccountLink({ href, icon: Icon, title, description, danger = false }: { href: string; icon: LucideIcon; title: string; description: string; danger?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl px-3 py-3 no-underline transition-colors duration-150 hover:bg-(--s-hover)">
      <Icon aria-hidden className={cn("size-[18px] shrink-0", danger ? "text-destructive" : "text-(--s-subtle)")} />
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-semibold", danger ? "text-destructive" : "text-(--s-ink)")}>{title}</span>
        <span className="block text-xs text-(--s-subtle)">{description}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-(--s-subtle) rtl:-scale-x-100" />
    </Link>
  );
}
