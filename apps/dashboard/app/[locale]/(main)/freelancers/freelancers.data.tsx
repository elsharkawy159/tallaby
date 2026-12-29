import { Suspense } from "react";
import { SearchX, UsersRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { talentCategoryName, talentCategoryNames } from "@workspace/lib/freelancers";
import { countFreelancerServices, listFreelancerServices, listTalentCategories } from "@workspace/lib/freelancers/server";
import { EmptyState, Note, PageHeader, SellerButton, SellerCard } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { ChipLink } from "../orders/orders-ui";
import { freelancersSellerId } from "./freelancers-session.server";
import { ServiceGrid } from "./freelancers-ui";
import { FreelancerSearch } from "./freelancers.client";
import { freelancersHref, parseFreelancerFilters } from "./freelancers.lib";
import { HiringSkeleton } from "./freelancers.skeletons";
import { HiringCard } from "./hiring.data";
import { talentHref } from "./talent-links";

/** The list is the same for every seller but changes with each rating, so it is read fresh. */
export async function FreelancersSection({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params] = await Promise.all([searchParams, freelancersSellerId()]);
  const filters = parseFreelancerFilters(params);
  const [locale, t, { cards, hasMore }, counts, categories] = await Promise.all([
    getLocale(),
    getTranslations("freelancers"),
    listFreelancerServices(filters),
    countFreelancerServices(filters.q),
    listTalentCategories(),
  ]);
  const total = Object.values(counts).reduce<number>((sum, count) => sum + (count ?? 0), 0);
  // A main category finds its subcategories' services too, so it counts them.
  const countOf = (key: string) => categories.filter((one) => one.key === key || one.parentKey === key).reduce((sum, one) => sum + (counts[one.key] ?? 0), 0);
  const filtered = Boolean(filters.q || filters.category);
  const first = { ...filters, page: 1 };
  const notice = params.notice === "busy" || params.notice === "gone" ? params.notice : null;

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <SellerButton variant="outline" asChild>
            <a href={talentHref("/join", locale)} target="_blank" rel="noopener">
              {t("join")}
            </a>
          </SellerButton>
        }
      />
      {notice && <Note tone="amber">{t(`notice.${notice}`)}</Note>}

      <Suspense fallback={<HiringSkeleton />}>
        <HiringCard />
      </Suspense>

      {(total > 0 || filtered) && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <FreelancerSearch filters={first} />
            <div role="group" aria-label={t("sort.label")} className="flex gap-1.5">
              {(["top", "new"] as const).map((sort) => (
                <ChipLink key={sort} href={freelancersHref({ ...first, sort })} active={filters.sort === sort}>
                  {t(`sort.${sort}`)}
                </ChipLink>
              ))}
            </div>
          </div>
          <nav aria-label={t("categoriesLabel")} className="-mx-1 flex flex-wrap gap-1.5 px-1 max-[720px]:flex-nowrap max-[720px]:overflow-x-auto max-[720px]:[scrollbar-width:none] max-[720px]:[&::-webkit-scrollbar]:hidden">
            <ChipLink href={freelancersHref({ ...first, category: null })} active={!filters.category}>
              {t("allCategories")} <Count value={total} />
            </ChipLink>
            {categories.filter(({ key }) => countOf(key) > 0 || key === filters.category).map((category) => (
              <ChipLink key={category.key} href={freelancersHref({ ...first, category: category.key })} active={category.key === filters.category}>
                {talentCategoryName(category, locale)} <Count value={countOf(category.key)} />
              </ChipLink>
            ))}
          </nav>
        </div>
      )}

      {cards.length > 0 ? (
        <ServiceGrid cards={cards} categories={talentCategoryNames(categories, locale)} />
      ) : (
        <SellerCard>
          <EmptyState
            icon={filtered ? SearchX : UsersRound}
            title={t(filtered ? "emptyFiltered.title" : "empty.title")}
            description={t(filtered ? "emptyFiltered.body" : "empty.body")}
            action={
              filtered ? (
                <SellerButton variant="outline" size="sm" asChild>
                  <Link href="/freelancers">{t("clearFilters")}</Link>
                </SellerButton>
              ) : undefined
            }
          />
        </SellerCard>
      )}
      {hasMore && (
        <div className="flex justify-center">
          <SellerButton variant="outline" asChild>
            <Link href={freelancersHref({ ...filters, page: filters.page + 1 })} scroll={false}>
              {t("loadMore")}
            </Link>
          </SellerButton>
        </div>
      )}
    </>
  );
}

const Count = ({ value }: { value: number }) => <span className="font-montserrat text-[11.5px] tabular-nums opacity-70">{value}</span>;
