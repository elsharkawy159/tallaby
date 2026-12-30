import { Mail, MessagesSquare } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { interviewTime, TEAM_ZONE, type MessageStatus } from "@workspace/lib/careers";
import type { MessageView } from "@workspace/lib/careers/server";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { SectionCard, StatusBadge, type BadgeTone } from "@/components/ui";

const TONES: Record<MessageStatus, BadgeTone> = { waiting: "info", sent: "info", delivered: "success", bounced: "danger", complained: "danger", failed: "danger", opened: "muted" };

/** What the team wrote to one applicant, and what became of each message. */
export async function Messages({ messages }: { messages: MessageView[] }) {
  if (messages.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations("team.compose"), getLocale()]);
  return (
    <SectionCard icon={MessagesSquare} title={t("history")}>
      <ul className="flex flex-col">
        {messages.map((message) => {
          const { day, time } = interviewTime(message.createdAt, TEAM_ZONE, locale);
          const Icon = message.channel === "email" ? Mail : WhatsAppIcon;
          return (
            <li key={message.id} className="flex flex-col gap-1.5 border-b border-(--s-line-soft) py-3 text-[13px] first:pt-0 last:border-b-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <Icon aria-hidden className="size-4 shrink-0 text-(--s-subtle)" />
                <b className="min-w-0 flex-1 text-(--s-ink)">
                  <bdi>{message.by}</bdi>
                </b>
                <StatusBadge tone={TONES[message.status]}>{t(`status.${message.status}`)}</StatusBadge>
              </div>
              <time dateTime={message.createdAt} className="text-xs text-(--s-subtle)">
                {day} · {time}
              </time>
              <details>
                <summary className="cursor-pointer text-(--s-link)">
                  <bdi className="[overflow-wrap:anywhere]">{message.subject || t("show")}</bdi>
                </summary>
                <p dir={message.locale === "ar" ? "rtl" : "ltr"} className="mt-2 rounded-(--s-r-field) bg-(--s-tint) p-3 leading-[1.8] [overflow-wrap:anywhere] whitespace-pre-wrap text-(--s-text)">
                  {message.body}
                </p>
              </details>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
