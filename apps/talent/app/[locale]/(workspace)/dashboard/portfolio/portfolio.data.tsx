import Image from "next/image";
import { ExternalLink, Images, Pencil } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FREELANCER_MAX_WORKS, freelancerImageUrl } from "@workspace/lib/freelancers";
import { listOwnWorks, type OwnWork } from "@workspace/lib/freelancers/server";
import { deleteWork } from "@/actions/works";
import { ConfirmDelete } from "@/components/confirm-delete.client";
import { Button, Card, EmptyState, StatusBadge } from "@/components/ui";
import { UsedBar } from "@/components/used-bar";
import { Link } from "@/i18n/navigation";
import { requireFreelancer } from "@/lib/auth/session.server";

export async function PortfolioData() {
  const { userId } = await requireFreelancer();
  const [t, works] = await Promise.all([getTranslations("portfolio"), listOwnWorks(userId)]);
  if (works.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={Images}
          title={t("emptyTitle")}
          description={t("emptyBody")}
          action={
            <Button asChild>
              <Link href="/dashboard/portfolio/new">{t("add")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }
  return (
    <>
      <UsedBar used={t("used", { count: works.length, max: FREELANCER_MAX_WORKS })} full={works.length >= FREELANCER_MAX_WORKS ? t("full") : null} href="/dashboard/portfolio/new" add={t("add")} />
      <ul className="grid grid-cols-3 gap-(--s-gap-page) max-[1200px]:grid-cols-2 max-[600px]:grid-cols-1">
        {works.map((work) => (
          <li key={work.id} className="min-w-0">
            <WorkCard work={work} />
          </li>
        ))}
      </ul>
    </>
  );
}

async function WorkCard({ work }: { work: OwnWork }) {
  const [t, tCommon] = await Promise.all([getTranslations("portfolio"), getTranslations("common")]);
  const cover = freelancerImageUrl(work.coverPath);
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10] bg-(--s-tint)">{cover && <Image src={cover} alt="" fill sizes="(max-width: 600px) 100vw, 380px" className="object-cover" />}</div>
      <div className="flex flex-1 flex-col gap-1.5 p-(--s-pad-card)">
        {work.hidden && (
          <div>
            <StatusBadge tone="danger">{t("hidden")}</StatusBadge>
            <p className="mt-1.5 text-xs text-(--s-subtle)">{t("hiddenNote")}</p>
          </div>
        )}
        <h2 className="line-clamp-2 text-sm leading-[1.6] font-bold break-words text-(--s-ink)">{work.title}</h2>
        {work.description && <p className="line-clamp-2 text-[13px] leading-[1.7] break-words text-(--s-muted)">{work.description}</p>}
        <div className="mt-auto flex items-center gap-2 pt-2">
          {work.link && (
            <a href={work.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-9 min-w-0 items-center gap-1.5 text-xs font-semibold text-(--s-link) hover:underline">
              <ExternalLink aria-hidden className="size-3.5 shrink-0" />
              <bdi className="truncate">{new URL(work.link).hostname.replace(/^www\./, "")}</bdi>
            </a>
          )}
          <Button asChild variant="mini" size="sm" className="ms-auto">
            <Link href={`/dashboard/portfolio/${work.id}`}>
              <Pencil aria-hidden />
              {tCommon("edit")}
            </Link>
          </Button>
          <ConfirmDelete id={work.id} name={work.title} remove={deleteWork} text={{ title: t("deleteTitle"), body: t("deleteBody"), confirm: t("deleteConfirm"), done: t("deleted") }} />
        </div>
      </div>
    </Card>
  );
}
