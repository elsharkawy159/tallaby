import type { Metadata } from "next";
import { MessagesSquare } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { listConversations } from "@workspace/chat-agent";
import { Button, EmptyState, SectionCard, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("manage.nav"))("chats") };
}

export default async function ChatsPage({ params, searchParams }: PageProps<"/[locale]/sites/[siteId]/chats">) {
  const { scope } = await requireSite((await params).siteId);
  const { after } = await searchParams;
  const [t, format, { items, next }] = await Promise.all([getTranslations("manage.chats"), getFormatter(), listConversations(scope, typeof after === "string" ? after : null)]);
  const root = `/sites/${scope.siteId}/chats`;
  return (
    <SectionCard icon={MessagesSquare} title={t("title")} description={t("body")}>
      {items.length === 0 ? (
        <EmptyState icon={MessagesSquare} title={t("none")} description={t("noneBody")} />
      ) : (
        <ul className="divide-y divide-(--s-line)">
          {items.map(({ id, firstQuestion, questions, lastMessageAt, needsHuman }) => (
            <li key={id}>
              <Link href={`${root}/${id}`} className="flex min-h-16 items-center gap-3 py-3 hover:bg-(--s-hover)">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span dir="auto" className="truncate text-[14px] font-semibold text-(--s-ink)">
                    {firstQuestion}
                  </span>
                  <span className="text-[12.5px] text-(--s-muted)">
                    {t("questions", { count: questions })} · {format.dateTime(new Date(lastMessageAt), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" })}
                  </span>
                </span>
                {needsHuman && <StatusBadge tone="warning">{t("needsYou")}</StatusBadge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <Button asChild variant="outline" className="self-start">
          <Link href={`${root}?${new URLSearchParams({ after: next })}`}>{t("more")}</Link>
        </Button>
      )}
    </SectionCard>
  );
}
