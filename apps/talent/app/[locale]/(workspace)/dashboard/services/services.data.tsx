import Image from "next/image";
import { Eye, Package, Pencil, UserRound } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl, freelancerPrice, serviceSlug, talentCategoryNames, type ServiceState } from "@workspace/lib/freelancers";
import { listOwnServices, type OwnService } from "@workspace/lib/freelancers/server";
import { deleteService } from "@/actions/services";
import { ConfirmDelete } from "@/components/confirm-delete.client";
import { Rating } from "@/components/service-card";
import { Button, Card, EmptyState, StatusBadge, type BadgeTone } from "@/components/ui";
import { UsedBar } from "@/components/used-bar";
import { Link } from "@/i18n/navigation";
import { requireFreelancer } from "@/lib/auth/session.server";
import { isShown } from "@/lib/public/public.lib";
import { getCategories, getSettings } from "@/lib/talent.server";
import { VisibleToggle } from "./visible-toggle.client";

const TONES: Record<ServiceState, BadgeTone> = { in_review: "warning", live: "success", hidden: "muted", rejected: "danger", edit_in_review: "info", edit_rejected: "danger" };

export async function ServicesData() {
  const { userId, freelancer } = await requireFreelancer();
  const [t, locale, services, { maxServices }, categories] = await Promise.all([getTranslations("services"), getLocale(), listOwnServices(userId), getSettings(), getCategories()]);
  const names = talentCategoryNames(categories, locale);
  if (services.length === 0) {
    return (
      <Card>
        {freelancer.photoPath ? (
          <EmptyState
            icon={Package}
            title={t("emptyTitle")}
            description={t("emptyBody")}
            action={
              <Button asChild>
                <Link href="/dashboard/services/new">{t("add")}</Link>
              </Button>
            }
          />
        ) : (
          <AddPhotoFirst />
        )}
      </Card>
    );
  }
  return (
    <>
      <UsedBar
        used={t("used", { count: services.length, max: maxServices })}
        full={services.length >= maxServices ? t("full") : null}
        href="/dashboard/services/new"
        add={t("add")}
      />
      <ul className="flex flex-col gap-3">
        {services.map((service) => (
          <li key={service.id}>
            <ServiceRow service={service} category={names[service.content.category]} open={freelancer.status === "active" && isShown(service)} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** People must see who is behind a service, so the photo comes before the first one. */
export async function AddPhotoFirst() {
  const t = await getTranslations("services");
  return (
    <EmptyState
      icon={UserRound}
      title={t("photoTitle")}
      description={t("photoBody")}
      action={
        <Button asChild>
          <Link href="/dashboard/profile">{t("photoAction")}</Link>
        </Button>
      }
    />
  );
}

async function ServiceRow({ service, category, open }: { service: OwnService; category: string | undefined; /** Others can see it now. */ open: boolean }) {
  const [t, tCommon, locale] = await Promise.all([getTranslations("services"), getTranslations("common"), getLocale()]);
  const { state, content, reason } = service;
  const cover = freelancerImageUrl(content.coverPath);
  const approved = state !== "in_review" && state !== "rejected";
  const note = state === "edit_in_review" || state === "edit_rejected" ? t(`stateNotes.${state}`) : null;
  return (
    <Card className="flex gap-4 p-3 max-[600px]:flex-col max-[600px]:gap-3">
      <div className="relative aspect-[16/10] w-44 shrink-0 self-start overflow-hidden rounded-(--s-r-row) bg-(--s-tint) max-[600px]:w-full">
        {cover && <Image src={cover} alt="" fill sizes="(max-width: 600px) 100vw, 176px" className="object-cover" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={TONES[state]}>{t(`states.${state}`)}</StatusBadge>
          <span className="text-xs text-(--s-subtle)">{category}</span>
        </div>
        <h2 className="text-sm leading-[1.6] font-bold break-words text-(--s-ink)">{content.title}</h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {approved && <Rating count={service.ratingCount} sum={service.ratingSum} />}
          {service.priceFrom && <span className="text-[13px] font-semibold text-(--s-text)">{t("from", { price: freelancerPrice(service.priceFrom, service.currency, locale) })}</span>}
        </div>
        {reason && <p className="text-[13px] break-words whitespace-pre-line text-destructive">{t("reason", { reason })}</p>}
        {note && <p className="text-xs text-(--s-subtle)">{note}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2 self-center max-[600px]:self-stretch">
        {approved && <VisibleToggle id={service.id} visible={service.isVisible} />}
        {open && (
          <Button asChild variant="mini" size="sm" className="max-[600px]:ms-auto">
            <Link href={`/services/${serviceSlug(content.title, service.shortId)}`} target="_blank">
              <Eye aria-hidden />
              {t("view")}
            </Link>
          </Button>
        )}
        <Button asChild variant="mini" size="sm" className={open ? undefined : "max-[600px]:ms-auto"}>
          <Link href={`/dashboard/services/${service.id}`}>
            <Pencil aria-hidden />
            {tCommon("edit")}
          </Link>
        </Button>
        <ConfirmDelete id={service.id} name={content.title} remove={deleteService} text={{ title: t("deleteTitle"), body: t("deleteBody"), confirm: t("deleteConfirm"), done: t("deleted") }} />
      </div>
    </Card>
  );
}
