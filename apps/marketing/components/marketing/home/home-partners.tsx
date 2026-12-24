import type { CSSProperties } from "react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Container } from "@/components/marketing/site/layout-primitives";
import { ChatGptMark, ClaudeMark } from "./ai-brand-marks";
import { HOME_PARTNERS, type PartnerMark } from "./home-partners.lib";

/** A partner's mark in a 36 px square; decorative, since its name is written beside it. */
function Mark({ mark }: { mark: PartnerMark }) {
  const box = "flex size-9 flex-none items-center justify-center rounded-xl";
  switch (mark.kind) {
    case "image":
      return <Image src={mark.src} alt="" width={36} height={36} loading="lazy" className="size-9 flex-none rounded-xl object-contain" />;
    case "claude":
      return (
        <span className={box}>
          <ClaudeMark className="size-7" />
        </span>
      );
    case "chatgpt":
      return (
        <span className={cn(box, "text-ink-900")}>
          <ChatGptMark className="size-7" />
        </span>
      );
    case "path":
      return (
        <span className={cn(box, "text-ink-900")} style={mark.chip ? { backgroundColor: mark.chip } : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden focusable="false" className={mark.chip ? "size-5" : "size-7"}>
            <path d={mark.path} fill={mark.fill} />
          </svg>
        </span>
      );
  }
}

/**
 * "Works with the names you trust" (owner, 2026-12-24): the payment, shipping, AI and marketing
 * services a Tallaby store connects to (home-partners.lib), in the same slow loop as the store logo
 * strip (`.store-marquee` in marketing.css: pauses on hover, one static wrapped row under reduced
 * motion). The first copy is the real list; the second only closes the loop and is hidden from
 * readers. The marks name integrations only: no endorsement is implied.
 */
export async function HomePartners() {
  const [t, locale] = await Promise.all([getTranslations("home.partners"), getLocale()]);
  const rtl = locale === "ar";
  // About 4 seconds a partner, the store strip's calm speed.
  const duration = `${Math.max(40, HOME_PARTNERS.length * 4)}s`;

  return (
    <section aria-labelledby="home-partners-title" className="py-10 min-[641px]:py-14">
      <Container className="mb-7 text-center">
        <h2 id="home-partners-title" className="text-[clamp(15px,1.6vw,17px)] leading-snug font-semibold text-ink-500">
          {t("title")}
        </h2>
      </Container>
      <div
        className="store-marquee logo-marquee overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]"
        dir="ltr"
        data-direction={rtl ? "rtl" : "ltr"}
        style={{ "--marquee-duration": duration } as CSSProperties}
      >
        <div className="store-marquee-track logo-marquee-track flex">
          {[0, 1].map((copy) => (
            <ul
              key={copy}
              aria-label={copy === 0 ? t("listLabel") : undefined}
              aria-hidden={copy === 1 ? true : undefined}
              data-marquee-copy={copy === 1 ? "" : undefined}
              className="m-0 flex flex-none list-none gap-3 p-0 pe-3"
            >
              {HOME_PARTNERS.map((partner) => (
                <li
                  key={partner.id}
                  className="flex h-[68px] flex-none items-center gap-3 rounded-2xl border border-line bg-surface ps-3 pe-5 transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:shadow-soft"
                >
                  <Mark mark={partner.mark} />
                  <span dir={rtl ? "rtl" : "ltr"} className="text-[15px] font-semibold whitespace-nowrap text-ink-900">
                    {partner.name[rtl ? "ar" : "en"]}
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
