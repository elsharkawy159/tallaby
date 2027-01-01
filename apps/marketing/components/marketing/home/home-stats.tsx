import { APPS } from "@workspace/apps";
import { getLocale, getTranslations } from "next-intl/server";
import { Container, Ltr } from "@/components/marketing/site/layout-primitives";
import { monthsSinceLaunch, roundUpStat } from "@/lib/marketing/platform-stats.lib";
import { getPageNow } from "@/lib/marketing/clock.server";
import { getPlatformStats } from "@/lib/marketing/platform-stats.server";
import { getTemplateGallery } from "@/lib/marketing/templates.server";
import { CountUp } from "./count-up.client";

type Stat = { key: string; value: number | null; text?: string; label: string; money?: boolean };

/**
 * The strip under "What is Tallaby?" (2026-11-25): real platform figures rounded down to a round step
 * (platform-stats.lib; stores are the real count and the GMV replaced products, owner 2026-12-23). A figure too
 * small to show gives way to a non-number fact, so the strip always has four cells.
 */
export async function HomeStats() {
  const locale = await getLocale();
  const [t, stats, templates, now] = await Promise.all([getTranslations("home.stats"), getPlatformStats(), getTemplateGallery(locale), getPageNow()]);
  // Live App Center apps (code catalog), rounded up like the other figures.
  const liveApps = APPS.filter((app) => app.status === "live" && !app.hidden).length;
  const appCount = roundUpStat(liveApps);

  const cells: Stat[] = [
    stats.stores !== null ? { key: "stores", value: stats.stores, label: t("stores", { months: monthsSinceLaunch(new Date(now)) }) } : { key: "minutes", value: null, text: "3", label: t("minutes") },
    stats.gmv !== null ? { key: "gmv", value: stats.gmv, money: true, label: t("gmv") } : { key: "ai", value: null, text: "AI", label: t("ai") },
    stats.orders !== null ? { key: "orders", value: stats.orders, label: t("orders") } : { key: "apps", value: appCount, label: t("apps") },
    // The exact count, as in the themes section below.
    templates.length >= 10 ? { key: "templates", value: null, text: String(templates.length), label: t("templates", { count: templates.length }) } : { key: "noCode", value: null, text: "0", label: t("noCode") },
  ];

  return (
    <section aria-label={t("label")} className="relative">
      <Container>
        <ul className="m-0 grid list-none grid-cols-2 overflow-hidden rounded-card border border-line bg-surface p-0 shadow-soft dark:shadow-none min-[861px]:grid-cols-4">
          {cells.map((cell, index) => (
            <li
              key={cell.key}
              className={[
                "flex flex-col items-center px-3 py-[26px] text-center",
                index % 2 === 1 ? "border-s border-line" : "",
                index >= 2 ? "border-t border-line min-[861px]:border-t-0" : "",
                index === 2 ? "min-[861px]:border-s" : "",
              ].join(" ")}
            >
              <span className="text-[clamp(30px,3vw,44px)] leading-[1.3] font-extrabold text-ink-900">
                {cell.value !== null ? <CountUp value={cell.value} locale={locale} money={cell.money} /> : <Ltr className="font-latin">{cell.text}</Ltr>}
              </span>
              <span className="text-[15px] text-pretty text-ink-500">{cell.label}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
