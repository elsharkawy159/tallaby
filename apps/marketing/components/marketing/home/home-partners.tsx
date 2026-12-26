import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Container } from "@/components/marketing/site/layout-primitives";
import { ChatGptMark, ClaudeMark } from "./ai-brand-marks";
import { HOME_PARTNERS, type PartnerMark } from "./home-partners.lib";

/** A partner's mark, 36 px; decorative, since its name is right under it. The tile stays white in dark mode, so black marks do too. */
function Mark({ mark }: { mark: PartnerMark }) {
  switch (mark.kind) {
    case "image":
      return <Image src={mark.src} alt="" width={36} height={36} loading="lazy" className="size-9 rounded-lg object-contain" />;
    case "claude":
      return <ClaudeMark className="size-9" />;
    case "chatgpt":
      return <ChatGptMark className="size-9" />;
    case "path":
      return (
        <span className={cn("grid size-9 place-items-center", mark.chip && "rounded-lg")} style={mark.chip ? { backgroundColor: mark.chip } : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden focusable="false" className={mark.chip ? "size-6" : "size-8"}>
            <path d={mark.path} fill={mark.fill} />
          </svg>
        </span>
      );
  }
}

/**
 * "Works with the names you trust" (owner, 2026-12-24; a named grid instead of a moving strip since the
 * 2026-12-26 redesign): the payment, shipping, AI and marketing services a Tallaby store connects to
 * (home-partners.lib). The marks name integrations only: no endorsement is implied.
 */
export async function HomePartners() {
  const [t, locale] = await Promise.all([getTranslations("home.partners"), getLocale()]);
  const lang = locale === "ar" ? "ar" : "en";

  return (
    <section aria-labelledby="home-partners-title" className="pt-[60px] pb-6">
      <Container>
        <h2 id="home-partners-title" className="mb-[26px] text-center text-lg leading-snug font-semibold text-ink-500">
          {t("title")}
        </h2>
        <ul aria-label={t("listLabel")} className="m-0 grid list-none grid-cols-5 gap-x-2 gap-y-[22px] p-0 min-[641px]:gap-x-3 min-[901px]:grid-cols-7">
          {HOME_PARTNERS.map((partner) => (
            <li key={partner.id} className="flex min-w-0 flex-col items-center gap-2 text-center">
              <span className="grid size-[52px] place-items-center rounded-2xl border border-line bg-white min-[480px]:size-[60px] text-teal-900">
                <Mark mark={partner.mark} />
              </span>
              <span className="text-[12px] leading-normal font-medium min-[480px]:text-[13px] text-ink-700">{partner.name[lang]}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
