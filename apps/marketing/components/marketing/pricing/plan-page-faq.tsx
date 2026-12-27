import { getTranslations } from "next-intl/server";
import { FaqAccordion, type FaqEntry } from "@/components/marketing/site/faq-accordion";
import { Container, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { CONTACT } from "@/lib/marketing/site.lib";
import { withPrices } from "./with-prices";

/** The question section of /subscription and /free-plan, laid out like the one on /pricing. */
export async function PlanPageFaq({ namespace }: { namespace: "subscriptionPage.faq" | "freePlanPage.faq" }) {
  const [t, tPricing] = await Promise.all([getTranslations(namespace), getTranslations("pricing.faq")]);
  const items = (t.raw("items") as FaqEntry[]).map((item) => ({ q: item.q, a: withPrices(String(item.a)) }));

  return (
    <Section id="faq" aria-labelledby="plan-faq-title" className="pt-0 min-[861px]:pt-0">
      <Container className="grid gap-7 min-[1081px]:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] min-[1081px]:gap-14">
        <Reveal>
          <SectionHeading
            id="plan-faq-title"
            kicker={tPricing("kicker")}
            title={t("title")}
            className="mb-0"
            description={tPricing.rich("desc", {
              link: (chunks) => (
                <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink-brand underline-offset-2 hover:underline">
                  {chunks}
                </a>
              ),
            })}
          />
        </Reveal>
        <Reveal>
          <FaqAccordion items={items} />
        </Reveal>
      </Container>
    </Section>
  );
}
