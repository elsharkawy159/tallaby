import { getTranslations } from "next-intl/server";
import { EcosystemCards } from "@/components/marketing/ecosystem/ecosystem-cards";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { Container, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { Link } from "@/i18n/navigation";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";

/** Every Tallaby product as a coloured card (owner, 2027-01-02). /ecosystem shows the same cards and how they work together. */
export async function HomeEcosystem() {
  const [t, pay] = await Promise.all([getTranslations("ecosystem.home"), getTallabyPayFacts("minute")]);
  return (
    <Section id="ecosystem" aria-labelledby="ecosystem-title">
      <Container>
        <Reveal>
          <SectionHeading id="ecosystem-title" kicker={t("kicker")} title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })} description={t("lead")} centered />
        </Reveal>
        <EcosystemCards payLive={pay?.live ?? false} />
        <div className="mt-8 flex justify-center">
          <CtaButton asChild tone="outline">
            <Link href="/ecosystem">{t("more")}</Link>
          </CtaButton>
        </div>
      </Container>
    </Section>
  );
}
