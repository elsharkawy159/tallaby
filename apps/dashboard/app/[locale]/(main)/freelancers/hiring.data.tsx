import { ClipboardList, Handshake, MessagesSquare, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { getHiringSummary } from "@workspace/lib/freelancers/server";
import { SellerButton, SellerCard, SellerCardHeader } from "@/components/seller-ui";
import { freelancersSellerId } from "./freelancers-session.server";
import { talentHref } from "./talent-links";

/** The seller's own jobs, messages and projects. They open on Tallaby Talent, so there is one of each to maintain (F-189g). */
export async function HiringCard() {
  const sellerId = await freelancersSellerId();
  const [t, locale] = await Promise.all([getTranslations("freelancers.hiring"), getLocale()]);
  // Without its numbers the card still leads there.
  const summary = await getHiringSummary(sellerId).catch((error) => {
    logServerError("freelancers", "hiring summary failed", { sellerId }, error);
    return null;
  });
  // Someone who never hired gives a name first. Straight to that step, past the "work or hire?" question.
  // A freelancer who never hired can still have messages, so something new always opens its own page.
  const open = (path: `/${string}`, news = 0) => talentHref(summary?.started === false && !news ? "/welcome?as=hire" : path, locale);
  const links = [
    { key: "jobs", href: "/dashboard/jobs", icon: ClipboardList, count: summary?.jobs, news: summary?.offers },
    { key: "messages", href: "/dashboard/messages", icon: MessagesSquare, count: undefined, news: summary?.unread },
    { key: "projects", href: "/dashboard/projects", icon: Handshake, count: summary?.projects, news: summary?.delivered },
  ] as const;
  return (
    <SellerCard aria-labelledby="hiring">
      <SellerCardHeader
        id="hiring"
        title={t("title")}
        description={t("description")}
        action={
          <SellerButton size="sm" asChild>
            <a href={open("/dashboard/jobs/new")} target="_blank" rel="noopener">
              <Plus aria-hidden />
              {t("post")}
            </a>
          </SellerButton>
        }
      />
      <ul className="grid grid-cols-3 gap-2.5 p-(--s-pad-card) max-[600px]:grid-cols-1 max-[600px]:px-4">
        {links.map(({ key, href, icon: Icon, count, news }) => (
          <li key={key} className="min-w-0">
            <a
              href={open(href, news)}
              target="_blank"
              rel="noopener"
              className="flex h-full items-center gap-3 rounded-(--s-r-field) border border-(--s-line) px-3.5 py-3 no-underline transition-colors duration-150 hover:border-(--s-outline-hover)"
            >
              <Icon aria-hidden className="size-[18px] shrink-0 text-(--s-subtle)" />
              <span className="min-w-0 flex-1">
                <b className="block text-[13.5px] font-bold text-(--s-ink)">{t(`${key}.title`)}</b>
                <span className={news ? "block text-[12.5px] font-semibold text-accent-ink" : "block text-[12.5px] text-(--s-muted)"}>{news ? t(`${key}.news`, { count: news }) : t(`${key}.none`)}</span>
              </span>
              {count ? <span className="font-montserrat text-[15px] font-bold tabular-nums text-(--s-ink)">{count}</span> : null}
            </a>
          </li>
        ))}
      </ul>
    </SellerCard>
  );
}
