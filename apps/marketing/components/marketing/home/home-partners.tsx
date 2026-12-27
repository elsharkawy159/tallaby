import * as React from "react";
import { Banknote, Bike } from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Container, Num } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { ChatGptMark, ClaudeMark } from "./ai-brand-marks";
import { HomeHeading } from "./home-card";
import { drawn, ORBIT_RINGS, orbitPosition, PARTNER_GROUPS, type OrbitRing, type PartnerMark } from "./home-partners.lib";

/** Logos shown in a row, four where rows are narrow; the row's number still counts them all. */
const ROW_LOGOS = 6;

function MarkArt({ mark }: { mark: PartnerMark }) {
  switch (mark.kind) {
    case "logo":
      return <Image src={mark.src} alt="" width={64} height={64} loading="lazy" className="size-full object-cover" />;
    case "mark":
      return <Image src={mark.src} alt="" width={64} height={64} loading="lazy" className="size-[74%] object-contain" />;
    case "cash":
      return <Banknote className="size-[56%]" aria-hidden />;
    case "riders":
      return <Bike className="size-[56%]" aria-hidden />;
    case "claude":
      return <ClaudeMark className="size-[62%]" />;
    case "chatgpt":
      return <ChatGptMark className="size-[62%]" />;
    case "path":
      return (
        <svg viewBox="0 0 24 24" aria-hidden focusable="false" className="size-[58%]">
          <path d={mark.path} fill={mark.fill} />
        </svg>
      );
  }
}

/** One mark on its tile. The tile stays white in dark mode, so black marks still show. Decorative: the rows name every service. */
function PartnerTile({ mark, className, style, ...props }: { mark: PartnerMark } & React.ComponentProps<"span">) {
  return (
    <span
      className={cn("grid place-items-center overflow-hidden rounded-[24%] border border-line bg-white text-teal-900", className)}
      style={mark.kind === "path" && mark.chip ? { ...style, backgroundColor: mark.chip } : style}
      {...props}
    >
      <MarkArt mark={mark} />
    </span>
  );
}

/** One circle: it turns, and each logo turns back at the same speed so it stays upright (`orbit-*` in marketing.css). */
function Ring({ ring }: { ring: OrbitRing }) {
  return (
    <span
      className="absolute rounded-full border border-dashed border-teal-700/25 dark:border-teal-300/25"
      style={{ inset: `${50 - ring.radius}%`, "--orbit-run": `${ring.run}s` } as React.CSSProperties}
    >
      <span data-back={ring.back} className="orbit-ring absolute inset-0">
        {ring.partners.map((partner, index) => (
          <PartnerTile
            key={partner.id}
            mark={partner.mark}
            className="orbit-item absolute size-[10cqw] -translate-1/2 shadow-raise"
            style={orbitPosition(index, ring.partners.length, ring.start)}
          />
        ))}
      </span>
    </span>
  );
}

/**
 * The integrations orbit (owner, 2026-12-27; it replaced the static "works with" grid): the services a
 * Tallaby store connects to, moving on circles around the store, with how many there are of each kind
 * (home-partners.lib). The marks name integrations only: no endorsement is implied.
 */
export async function HomePartners() {
  const [t, locale] = await Promise.all([getTranslations("home.partners"), getLocale()]);
  const lang = locale === "ar" ? "ar" : "en";

  return (
    <section aria-labelledby="home-partners-title" className="pt-14 pb-6 min-[861px]:pt-[72px]">
      <Container>
        <div className="grid items-center gap-x-14 gap-y-8 overflow-hidden rounded-band bg-tint px-4 py-10 min-[641px]:px-10 min-[1081px]:grid-cols-2 min-[1081px]:grid-rows-[1fr_auto_auto_1fr] min-[1081px]:gap-y-9 min-[1081px]:px-16 min-[1081px]:py-14">
          <Reveal className="min-w-0 max-[1081px]:mx-auto min-[1081px]:row-start-2">
            <HomeHeading
              id="home-partners-title"
              title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
              description={t("lead")}
              className="mb-0 max-[1081px]:items-center max-[1081px]:text-center max-[901px]:mb-0"
            />
          </Reveal>

          {/* Decorative: the rows say the same in text. */}
          <div aria-hidden className="orbit @container relative mx-auto aspect-square w-full max-w-[580px] min-[1081px]:col-start-2 min-[1081px]:row-span-4 min-[1081px]:row-start-1">
            <span className="orbit-glow absolute inset-[12%] rounded-full" />
            <span className="absolute top-1/2 left-1/2 flex size-[21cqw] -translate-1/2 flex-col items-center justify-center gap-[1cqw] rounded-full bg-teal-900 text-white shadow-stage ring-[1.4cqw] ring-white/70 dark:ring-white/10">
              <Image src="/logo-white.png" alt="" width={94} height={24} className="h-auto w-[13cqw]" />
              <span className="text-[max(10px,2.5cqw)] leading-tight font-semibold text-white/75">{t("yourStore")}</span>
            </span>
            {ORBIT_RINGS.map((ring) => (
              <Ring key={ring.id} ring={ring} />
            ))}
          </div>

          <ul aria-label={t("listLabel")} className="m-0 flex w-full min-w-0 list-none flex-col gap-3 p-0 max-[1081px]:mx-auto max-[1081px]:max-w-[580px] min-[1081px]:row-start-3">
            {PARTNER_GROUPS.map((group) => (
              <li key={group.id} className="flex min-h-[62px] items-center gap-3 rounded-card-sm border border-line bg-surface px-4 py-3 min-[641px]:gap-4 min-[641px]:px-5">
                <Num className="w-6 flex-none text-center text-[26px] leading-none font-extrabold text-ink-900 min-[641px]:w-8 min-[641px]:text-[32px]">{group.partners.length}</Num>
                <span className="min-w-0 flex-1 text-[15px] leading-snug font-bold text-ink-900">{t(`groups.${group.id}`, { count: group.partners.length })}</span>
                <span className="sr-only">{group.partners.map((partner) => partner.name[lang]).join(lang === "ar" ? "، " : ", ")}</span>
                <span aria-hidden className="flex flex-none gap-1 min-[641px]:gap-1.5">
                  {drawn(group.partners)
                    .slice(0, ROW_LOGOS)
                    .map((partner) => (
                      <PartnerTile key={partner.id} mark={partner.mark} className="size-7 min-[641px]:size-9 max-[640px]:nth-[n+5]:hidden min-[1081px]:max-[1279px]:nth-[n+5]:hidden" />
                    ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
