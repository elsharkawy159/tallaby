import type { Metadata } from "next";
import { Package, Search } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { listSiteProducts } from "@workspace/chat-agent";
import { hideProduct } from "@/actions/site";
import { RowButton } from "@/components/manage/row-button.client";
import { Button, EmptyState, SectionCard, StatusBadge, TextInput } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";
import { priceText } from "@/lib/price-text.lib";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("manage.nav"))("products") };
}

export default async function ProductsPage({ params, searchParams }: PageProps<"/[locale]/sites/[siteId]/products">) {
  const { scope } = await requireSite((await params).siteId);
  const search = await searchParams;
  const query = typeof search.q === "string" ? search.q.slice(0, 100) : "";
  const hidden = search.hidden === "1";
  const page = Math.min(1_000, Math.max(1, Math.trunc(Number(search.page)) || 1));
  const [t, locale, { items, more }] = await Promise.all([getTranslations("manage.products"), getLocale(), listSiteProducts(scope, { query, page, hidden })]);
  const root = `/sites/${scope.siteId}/products`;
  const hrefOf = (change: { page?: number; hidden?: boolean }) => {
    const to = new URLSearchParams({ ...(query && { q: query }), ...((change.hidden ?? hidden) && { hidden: "1" }), ...((change.page ?? 1) > 1 && { page: String(change.page) }) });
    return to.size ? `${root}?${to}` : root;
  };
  return (
    <SectionCard icon={Package} title={t("title")} description={t("body")}>
      <form role="search" className="flex gap-2">
        {hidden && <input type="hidden" name="hidden" value="1" />}
        <TextInput type="search" name="q" defaultValue={query} aria-label={t("search")} placeholder={t("search")} />
        <Button type="submit" variant="outline" aria-label={t("find")}>
          <Search aria-hidden />
        </Button>
      </form>
      <Link href={hrefOf({ hidden: !hidden })} className="flex min-h-11 items-center self-start text-[13px] font-semibold text-(--s-link) hover:underline">
        {t(hidden ? "showAll" : "showHidden")}
      </Link>
      {items.length === 0 ? (
        <EmptyState icon={Package} title={t("none")} />
      ) : (
        <ul className="divide-y divide-(--s-line)">
          {items.map(({ id, title, url, image, price, currency, hidden: isHidden }) => (
            <li key={id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-(--s-fill)">
                {/* eslint-disable-next-line @next/next/no-img-element -- the store's own photo, at its own address */}
                {image && <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col text-[13.5px]">
                <a href={url} target="_blank" rel="noopener noreferrer" dir="auto" className="line-clamp-2 font-semibold text-(--s-ink) hover:underline">
                  {title}
                </a>
                <span className="text-(--s-muted)">{price === null ? t("noPrice") : priceText(price, currency, locale)}</span>
              </span>
              {isHidden && <StatusBadge>{t("hidden")}</StatusBadge>}
              <RowButton action={hideProduct.bind(null, scope.siteId, id, !isHidden)}>{t(isHidden ? "show" : "hide")}</RowButton>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2 empty:hidden">
        {page > 1 && (
          <Button asChild variant="outline">
            <Link href={hrefOf({ page: page - 1 })}>{t("before")}</Link>
          </Button>
        )}
        {more && (
          <Button asChild variant="outline">
            <Link href={hrefOf({ page: page + 1 })}>{t("after")}</Link>
          </Button>
        )}
      </div>
    </SectionCard>
  );
}
