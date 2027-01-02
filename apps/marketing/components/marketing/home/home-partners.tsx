import type { CSSProperties } from "react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { ForwardArrow } from "@/components/marketing/site/direction-icons";
import { Container } from "@/components/marketing/site/layout-primitives";
import { Link } from "@/i18n/navigation";
import { ChatGptMark, ClaudeMark } from "./ai-brand-marks";
import { HOME_PARTNERS, type PartnerMark } from "./home-partners.lib";

/** A partner's mark in a 48 px square; decorative, since its name is in the card for screen readers. */
function Mark({ mark }: { mark: PartnerMark }) {
  const box = "flex size-12 flex-none items-center justify-center rounded-xl";
  switch (mark.kind) {
    case "image":
      return <Image src={mark.src} alt="" width={48} height={48} loading="lazy" className="size-12 flex-none rounded-xl object-contain" />;
    case "claude":
      return (
        <span className={box}>
          <ClaudeMark className="size-10" />
        </span>
      );
    case "chatgpt":
      return (
        <span className={cn(box, "text-ink-900")}>
          <ChatGptMark className="size-10" />
        </span>
      );
    case "path":
      return (
        <span className={cn(box, "text-ink-900")} style={mark.chip ? { backgroundColor: mark.chip } : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden focusable="false" className={mark.chip ? "size-8" : "size-10"}>
            <path d={mark.path} fill={mark.fill} />
          </svg>
        </span>
      );
  }
}

/**
 * "Trusted by" (owner's title, 2027-01-02): the payment, shipping, AI and marketing
 * services a Tallaby store connects to (home-partners.lib), in the same slow loop as the store logo
 * strip (`.store-marquee` in marketing.css: pauses on hover, one static wrapped row under reduced
 * motion). Logos only (owner, 2026-12-24): the names are for screen readers. The first copy is the
 * real list; the others only close the loop and are hidden from readers. The marks name integrations
 * only. The button opens /partners, the partner program.
 */
export async function HomePartners() {
  const [t, locale] = await Promise.all([getTranslations("home.partners"), getLocale()]);
  const rtl = locale === "ar";
  // The track slides by half its width (two copies), about 2.5 seconds a logo: the store strip's calm speed.
  const duration = `${HOME_PARTNERS.length * 2 * 2.5}s`;

  return (
    <section aria-labelledby="home-partners-title" className="py-10 min-[641px]:py-14">
      <Container className="mb-7 text-center">
        <h2 id="home-partners-title" className="text-[clamp(15px,1.6vw,17px)] leading-snug font-semibold text-ink-500">
          {t("title")}
        </h2>
      </Container>
      <div
        data-loops
        className="store-marquee logo-marquee overflow-hidden"
        dir="ltr"
        data-direction={rtl ? "rtl" : "ltr"}
        style={{ "--marquee-duration": duration } as CSSProperties}
      >
        <div className="store-marquee-track logo-marquee-track flex">
          {/* Four copies: half the track (about 3,000 px) must be wider than the screen, or the loop shows a gap. */}
          {[0, 1, 2, 3].map((copy) => (
            <ul
              key={copy}
              aria-label={copy === 0 ? t("listLabel") : undefined}
              aria-hidden={copy > 0 ? true : undefined}
              data-marquee-copy={copy > 0 ? "" : undefined}
              className="m-0 flex flex-none list-none gap-3 p-0 pe-3"
            >
              {HOME_PARTNERS.map((partner) => (
                <li
                  key={partner.id}
                  className="relative flex h-[76px] w-24 flex-none items-center justify-center rounded-2xl border border-line bg-surface transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:shadow-soft"
                >
                  <Mark mark={partner.mark} />
                  <span className="sr-only">{partner.name[rtl ? "ar" : "en"]}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <Container className="mt-8 flex justify-center">
        <CtaButton asChild tone="outline">
          <Link href="/partners">
            {t("join")}
            <ForwardArrow />
          </Link>
        </CtaButton>
      </Container>
    </section>
  );
}
