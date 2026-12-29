import type { Metadata } from "next";
import { MessageCircleOff } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl, isChatAbout } from "@workspace/lib/freelancers";
import { getNewChat } from "@workspace/lib/freelancers/server";
import { saveClientName } from "@/actions/hiring";
import { ClientNameForm } from "@/components/client-name-form.client";
import { SingleFrame } from "@/components/shell/single-frame";
import { Button, Card, EmptyState } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { Link, redirect } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session.server";
import { FirstMessage } from "./first-message.client";

/** Waits for the session, so a pair that already talks goes straight to its conversation. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("chat");
  return { title: t("newTitle"), robots: { index: false } };
}

type Props = { params: Promise<{ kind: string; id: string }> };

/**
 * The first message to someone, from a freelancer, a service, a job or a
 * proposal. Outside the workspace: a new account needs only a name to write.
 */
export default async function NewChatPage({ params }: Props) {
  const [{ kind, id }, user, t, locale] = await Promise.all([params, requireUser(), getTranslations("chat"), getLocale()]);
  const about = isChatAbout(kind) ? { kind, id } : null;
  const chat = about && (await getNewChat(user.id, about));
  if (chat?.conversationId) return redirect({ href: `/dashboard/messages/${chat.conversationId}`, locale });
  if (!about || !chat) {
    return (
      <SingleFrame>
        <Card>
          <EmptyState
            icon={MessageCircleOff}
            title={t("cantTitle")}
            description={t("cantBody")}
            action={
              <Button asChild variant="outline">
                <Link href="/freelancers">{t("cantAction")}</Link>
              </Button>
            }
          />
        </Card>
      </SingleFrame>
    );
  }
  const name = chat.person.name ?? t("someone");
  return (
    <SingleFrame>
      <Card className="overflow-hidden">
        <header className="flex items-center gap-3.5 p-(--s-pad-card) max-[600px]:p-4">
          <Avatar name={name} src={freelancerImageUrl(chat.person.photoPath)} size={52} />
          <div className="min-w-0">
            <h1 className="truncate text-(length:--s-fs-head) font-bold text-(--s-ink)">
              <bdi>{t("writeTo", { name })}</bdi>
            </h1>
            {chat.title && (
              <p className="truncate text-[13px] text-(--s-muted)">
                {t(`about.${kind as "job"}`)} <bdi>{chat.title}</bdi>
              </p>
            )}
          </div>
        </header>
        {chat.needsClient ? (
          <div className="flex flex-col gap-4 border-t border-(--s-line) p-(--s-pad-card) max-[600px]:p-4">
            <p className="text-[13px] leading-[1.7] text-(--s-muted)">{t("nameFirst")}</p>
            <ClientNameForm action={saveClientName} submit={t("continue")} />
          </div>
        ) : (
          <FirstMessage about={about} />
        )}
      </Card>
    </SingleFrame>
  );
}
