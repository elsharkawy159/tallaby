import type { Metadata } from "next";
import { PackageX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { freelancerImageUrl } from "@workspace/lib/freelancers";
import { getNewChat } from "@workspace/lib/freelancers/server";
import { saveClientName } from "@/actions/hiring";
import { ClientNameForm } from "@/components/client-name-form.client";
import { SingleFrame } from "@/components/shell/single-frame";
import { Button, Card, EmptyState } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session.server";
import { RequestForm } from "./request-form.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("deals");
  return { title: t("request.title"), robots: { index: false } };
}

/** Asks for one service. Outside the workspace, like a first message: a new account needs only a name. */
export default async function RequestPage({ params }: { params: Promise<{ serviceId: string }> }) {
  const [{ serviceId }, user, t, tChat] = await Promise.all([params, requireUser(), getTranslations("deals"), getTranslations("chat")]);
  const start = await getNewChat(user.id, { kind: "service", id: serviceId });
  if (!start) {
    return (
      <SingleFrame>
        <Card>
          <EmptyState
            icon={PackageX}
            title={t("request.cantTitle")}
            description={t("request.cantBody")}
            action={
              <Button asChild variant="outline">
                <Link href="/services">{t("request.cantAction")}</Link>
              </Button>
            }
          />
        </Card>
      </SingleFrame>
    );
  }
  const name = start.person.name ?? tChat("someone");
  return (
    <SingleFrame>
      <Card className="overflow-hidden">
        <header className="flex items-center gap-3.5 p-(--s-pad-card) max-[600px]:p-4">
          <Avatar name={name} src={freelancerImageUrl(start.person.photoPath)} size={52} />
          <div className="min-w-0">
            <h1 className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{t("request.title")}</h1>
            <p className="text-[13px] leading-[1.7] [overflow-wrap:anywhere] text-(--s-muted)">{t("request.of", { title: start.title ?? "", name })}</p>
          </div>
        </header>
        {start.needsClient ? (
          <div className="flex flex-col gap-4 border-t border-(--s-line) p-(--s-pad-card) max-[600px]:p-4">
            <p className="text-[13px] leading-[1.7] text-(--s-muted)">{tChat("nameFirst")}</p>
            <ClientNameForm action={saveClientName} submit={tChat("continue")} />
          </div>
        ) : (
          <RequestForm serviceId={serviceId} />
        )}
      </Card>
    </SingleFrame>
  );
}
