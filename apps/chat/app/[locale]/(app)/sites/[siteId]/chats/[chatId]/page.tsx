import { notFound } from "next/navigation";
import { MessagesSquare } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { readConversation } from "@workspace/chat-agent";
import { Button, SectionCard } from "@/components/ui";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("manage.nav"))("chats") };
}

export default async function ChatPage({ params }: PageProps<"/[locale]/sites/[siteId]/chats/[chatId]">) {
  const { siteId, chatId } = await params;
  const { scope } = await requireSite(siteId);
  const messages = z.uuid().safeParse(chatId).success ? await readConversation(scope, chatId, await getLocale()) : null;
  if (!messages) notFound();
  const [t, tReady, format] = await Promise.all([getTranslations("manage.chats"), getTranslations("manage.ready"), getFormatter()]);
  return (
    <SectionCard icon={MessagesSquare} title={t("one")}>
      <ol className="flex flex-col gap-3">
        {messages.map(({ turnId, role, kind, body, topic, needsHuman, products, at }) => {
          const mine = role === "user";
          // Answers written in code are saved by their name only.
          const text = body || (kind === "failed" ? t("failed") : topic && tReady.has(topic as "human") ? tReady(topic as "human") : t("readyAnswer"));
          return (
            <li key={`${turnId}-${role}`} className={cn("flex max-w-[85%] flex-col gap-1", mine ? "self-end items-end" : "self-start")}>
              <span dir="auto" className={cn("rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-[1.8] whitespace-pre-wrap [overflow-wrap:anywhere]", mine ? "bg-(--s-solid) text-(--s-solid-fg)" : "bg-(--s-fill) text-(--s-text)")}>
                {text}
              </span>
              {products.length > 0 && (
                <span dir="auto" className="text-[12px] text-(--s-muted)">
                  {t("showed", { products: products.join("، ") })}
                </span>
              )}
              <span className="text-[11.5px] text-(--s-subtle)">
                {t(mine ? "shopper" : "assistant")} · {format.dateTime(new Date(at), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" })}
                {needsHuman && ` · ${t("needsYou")}`}
              </span>
            </li>
          );
        })}
      </ol>
      <Button asChild variant="outline" className="self-start">
        <Link href={`/sites/${scope.siteId}/chats`}>{t("back")}</Link>
      </Button>
    </SectionCard>
  );
}
