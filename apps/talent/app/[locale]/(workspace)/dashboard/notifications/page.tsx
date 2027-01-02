import { Suspense } from "react";
import { BadgeCheck, Bell, BriefcaseBusiness, CircleCheck, CircleX, FileText, Handshake, Inbox, MailOpen, MessageSquareReply, PackageCheck, Play, ReceiptText, RotateCcw, ShieldAlert, ShieldCheck, Star, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { talentBellHref, type TalentBell } from "@workspace/lib/freelancers";
import { listTalentNotifications } from "@workspace/lib/freelancers/server";
import { cn } from "@workspace/ui/lib/utils";
import { Card, EmptyState, IconTile, PageContainer, PageHeader, type Tone } from "@/components/ui";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { Link } from "@/i18n/navigation";
import { requireMember } from "@/lib/auth/session.server";
import { formatDate, formatTime } from "@/lib/i18n/format.lib";
import { ReadBell } from "./read-bell.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("bell");
  return { title: t("title") };
}

const LOOKS: Record<TalentBell, { icon: LucideIcon; tone: Tone }> = {
  proposal_received: { icon: FileText, tone: "primary" },
  proposal_accepted: { icon: BriefcaseBusiness, tone: "success" },
  proposal_rejected: { icon: CircleX, tone: "neutral" },
  job_invitation: { icon: MailOpen, tone: "accent" },
  job_allowed: { icon: ShieldCheck, tone: "success" },
  proposal_allowed: { icon: ShieldCheck, tone: "success" },
  text_refused: { icon: ShieldAlert, tone: "danger" },
  job_removed: { icon: CircleX, tone: "danger" },
  request_received: { icon: Inbox, tone: "primary" },
  request_declined: { icon: CircleX, tone: "neutral" },
  quote_received: { icon: ReceiptText, tone: "primary" },
  quote_accepted: { icon: Handshake, tone: "success" },
  quote_declined: { icon: CircleX, tone: "neutral" },
  project_started: { icon: Play, tone: "primary" },
  project_delivered: { icon: PackageCheck, tone: "success" },
  project_revision: { icon: RotateCcw, tone: "accent" },
  project_completed: { icon: CircleCheck, tone: "success" },
  project_cancelled: { icon: CircleX, tone: "neutral" },
  review_received: { icon: Star, tone: "accent" },
  review_answered: { icon: MessageSquareReply, tone: "primary" },
  identity_verified: { icon: BadgeCheck, tone: "success" },
  identity_rejected: { icon: ShieldAlert, tone: "danger" },
};

export default async function NotificationsPage() {
  const t = await getTranslations("bell");
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense fallback={<CardsSkeleton cards={1} />}>
        <Notifications />
      </Suspense>
    </PageContainer>
  );
}

async function Notifications() {
  const { userId } = await requireMember();
  const [t, tChat, locale, notifications] = await Promise.all([getTranslations("bell"), getTranslations("chat"), getLocale(), listTalentNotifications(userId)]);
  if (notifications.length === 0) {
    return (
      <Card>
        <EmptyState icon={Bell} title={t("emptyTitle")} description={t("emptyBody")} />
      </Card>
    );
  }
  return (
    <Card>
      <ReadBell newest={notifications[0]!.id} />
      <ul className="divide-y divide-(--s-line-soft)">
        {notifications.map(({ id, type, data, read, createdAt }) => (
          <li key={id}>
            <Link href={talentBellHref(type, data.ref)} className="flex items-start gap-3.5 px-(--s-pad-card) py-4 transition-colors hover:bg-(--s-hover) max-[600px]:px-4">
              <IconTile {...LOOKS[type]} />
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm leading-[1.7] [overflow-wrap:anywhere] text-(--s-text)", !read && "font-bold text-(--s-ink)")}>{t(`types.${type}`, { name: data.name ?? tChat("someone"), title: data.title })}</span>
                <time dateTime={createdAt} className="text-xs text-(--s-subtle)">
                  {formatDate(createdAt, locale)}, {formatTime(createdAt, locale)}
                </time>
              </span>
              {!read && (
                <span className="mt-2 size-2 shrink-0 rounded-full bg-primary">
                  <span className="sr-only">{tChat("new")}</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
