import type { Metadata } from "next";
import { HelpCircle, MessagesSquare, Package } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { countUnanswered, readSiteStats } from "@workspace/chat-agent";
import { Button, Card, EmptyState, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("manage.nav"))("home") };
}

function Bars({ rows }: { rows: { label: string; count: number }[] }) {
  const most = Math.max(...rows.map(({ count }) => count), 1);
  return (
    <ul className="flex flex-col gap-3">
      {rows.map(({ label, count }) => (
        <li key={label} className="flex flex-col gap-1.5 text-[13px]">
          <span className="flex justify-between gap-3">
            <span dir="auto" className="min-w-0 truncate font-semibold text-(--s-text)">
              {label}
            </span>
            <span className="text-(--s-muted)">{count}</span>
          </span>
          <span aria-hidden className="h-1.5 rounded-full bg-(--s-fill)">
            <span className="block h-full rounded-full bg-(--s-primary)" style={{ width: `${(count / most) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function HomePage({ params }: PageProps<"/[locale]/sites/[siteId]">) {
  const { scope } = await requireSite((await params).siteId);
  const locale = await getLocale();
  const [t, tTopic, format, stats, unanswered] = await Promise.all([getTranslations("manage.home"), getTranslations("manage.topics"), getFormatter(), readSiteStats(scope, locale), countUnanswered(scope)]);
  const share = stats.questions ? format.number(stats.answered / stats.questions, { style: "percent" }) : "–";
  const numbers = [
    ["opened", stats.opened],
    ["chats", stats.chats],
    ["questions", stats.questions],
    ["answered", share],
    ["shown", stats.shown],
    ["clicked", stats.clicked],
  ] as const;
  return (
    <>
      {unanswered > 0 && (
        <SectionCard icon={HelpCircle} tone="accent" title={t("unanswered", { count: unanswered })} description={t("unansweredBody")}>
          <Button asChild className="self-start">
            <Link href={`/sites/${scope.siteId}/knowledge`}>{t("answer")}</Link>
          </Button>
        </SectionCard>
      )}
      <section aria-label={t("period")} className="flex flex-col gap-2">
        <h1 className="text-[13px] font-semibold text-(--s-muted)">{t("period")}</h1>
        <dl className="grid grid-cols-3 gap-3 max-[720px]:grid-cols-2">
          {numbers.map(([key, value]) => (
            <Card key={key} className="flex flex-col-reverse justify-end gap-1 p-4">
              <dt className="text-[12.5px] text-(--s-muted)">{t(key)}</dt>
              <dd className="text-[24px] leading-tight font-bold text-(--s-ink)">{value}</dd>
            </Card>
          ))}
        </dl>
      </section>
      <div className="grid items-start gap-5 min-[800px]:grid-cols-2">
        <SectionCard icon={MessagesSquare} title={t("topTopics")}>
          {stats.topics.length ? <Bars rows={stats.topics.map(({ topic, count }) => ({ label: tTopic.has(topic as "products") ? tTopic(topic as "products") : topic, count }))} /> : <EmptyState icon={MessagesSquare} title={t("none")} />}
        </SectionCard>
        <SectionCard icon={Package} title={t("topProducts")}>
          {stats.products.length ? <Bars rows={stats.products.map(({ title, count }) => ({ label: title, count }))} /> : <EmptyState icon={Package} title={t("none")} />}
        </SectionCard>
      </div>
    </>
  );
}
