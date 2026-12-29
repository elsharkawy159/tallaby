"use client";

import { useState } from "react";
import { AlertCircle, Images, Package, Tag } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  FREELANCER_CATEGORIES,
  FREELANCER_CURRENCIES,
  FREELANCER_MAX_IMAGES,
  freelancerPrice,
  freelancerServiceSchema,
  SERVICE_DESCRIPTION_MAX,
  SERVICE_DESCRIPTION_MIN,
  SERVICE_TITLE_MAX,
  SERVICE_TITLE_MIN,
  type FreelancerCategory,
  type FreelancerCurrency,
} from "@workspace/lib/freelancers";
import type { OwnService } from "@workspace/lib/freelancers/server";
import { saveService } from "@/actions/services";
import { ActionErrorNote } from "@/components/action-error.client";
import { CoverPicker, GalleryPicker, uploadSrc, useUploadProblem } from "@/components/image-picker.client";
import { ServiceCard } from "@/components/service-card";
import { Button, Field, FieldRow, invalidProps, Note, SectionCard, SelectInput, TextArea, TextInput, Toggle } from "@/components/ui";
import { WithPreview } from "@/components/ui/with-preview";
import { useRouter } from "@/i18n/navigation";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { useUploads } from "@/lib/use-uploads.client";

const typedPrice = (saved: string | null | undefined) => (saved ?? "").replace(/\.00$/, "");

export function ServiceForm({ id: givenId, service, person }: { id: string; /** Null for a new one. */ service: OwnService | null; person: { name: string; photo: string | null } }) {
  const t = useTranslations("fields");
  const tServices = useTranslations("services");
  const tCategories = useTranslations("categories");
  const tCurrencies = useTranslations("currencies");
  const tCommon = useTranslations("common");
  const tInvalid = useTranslations("invalid");
  const tUploads = useTranslations("uploads");
  const locale = useLocale();
  const router = useRouter();
  const { id, isWrong, accepts, onInput } = useFields();
  // A refresh of the page brings another id for a new service. This form keeps its first one.
  const [serviceId] = useState(givenId);
  // An edit that waits or was rejected goes on from where the freelancer left it.
  const saved = service?.edit ?? service?.content;
  const cover = useUploads({ saved: saved?.coverPath ? [saved.coverPath] : [], max: 1, kind: "photo" });
  const gallery = useUploads({ saved: saved?.galleryPaths ?? [], max: FREELANCER_MAX_IMAGES, kind: "photo" });
  const coverProblem = useUploadProblem(cover);
  const galleryProblem = useUploadProblem(gallery);
  const [title, setTitle] = useState(saved?.title ?? "");
  const [category, setCategory] = useState<FreelancerCategory | "">(saved?.category ?? "");
  const [description, setDescription] = useState(saved?.description ?? "");
  const [price, setPrice] = useState(typedPrice(service?.priceFrom));
  const [currency, setCurrency] = useState<FreelancerCurrency>(service?.currency ?? "EGP");
  const [visible, setVisible] = useState(service?.isVisible ?? true);
  const approved = service !== null && service.state !== "in_review" && service.state !== "rejected";
  const { pending, result, run } = useServerAction(saveService, { error: "generic" }, (answer) => {
    if (answer.error !== null) return;
    toast.success(tServices(!answer.sent ? "saved" : approved ? "editSent" : "sent"));
    router.push("/dashboard/services");
  });
  const uploading = cover.uploading || gallery.uploading;

  const submit = onSubmitFields((_field, form) => {
    const input = { title, category: category as FreelancerCategory, description, coverPath: cover.paths[0] ?? "", galleryPaths: gallery.paths, priceFrom: price, currency, isVisible: visible };
    if (accepts(freelancerServiceSchema, input, form)) run(serviceId, input);
  });
  const error = (name: Parameters<typeof tInvalid>[0], values?: Record<string, number>) => isWrong(name) && tInvalid(name, values);
  const titleError = error("title", { min: SERVICE_TITLE_MIN, max: SERVICE_TITLE_MAX });
  const categoryError = error("category");
  const descriptionError = error("description", { min: SERVICE_DESCRIPTION_MIN, max: SERVICE_DESCRIPTION_MAX });
  const coverError = coverProblem ?? (cover.uploads.length === 0 && error("coverPath"));
  const priceError = error("priceFrom");
  const shownPrice = freelancerServiceSchema.shape.priceFrom.safeParse(price).data ?? null;

  return (
    <WithPreview
      title={tServices("preview")}
      preview={
        <ServiceCard
          title={title.trim()}
          category={category || null}
          cover={uploadSrc(cover.uploads.at(-1))}
          person={person}
          price={shownPrice && tServices("from", { price: freelancerPrice(shownPrice, currency, locale) })}
          rating={{ count: service?.ratingCount ?? 0, sum: service?.ratingSum ?? 0 }}
        />
      }
    >
      <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-(--s-gap-page)">
        {service?.reason && (
          <Note tone="danger" icon={AlertCircle}>
            <b className="block font-bold">{tServices(`states.${service.state}`)}</b>
            <span className="break-words whitespace-pre-line">{tServices("reason", { reason: service.reason })}</span>
          </Note>
        )}
        {approved && <Note tone="info">{tServices("reviewNote")}</Note>}

        <SectionCard icon={Package} title={tServices("about")}>
          <Field label={tServices("titleLabel")} htmlFor={id("title")} error={titleError}>
            <TextInput id={id("title")} name="title" autoComplete="off" placeholder={tServices("titlePlaceholder")} maxLength={SERVICE_TITLE_MAX} value={title} onChange={(event) => setTitle(event.target.value)} {...invalidProps(id("title"), titleError)} />
          </Field>
          <Field label={t("category")} htmlFor={id("category")} error={categoryError}>
            <SelectInput id={id("category")} name="category" value={category} onChange={(event) => setCategory(event.target.value as FreelancerCategory)} {...invalidProps(id("category"), categoryError)}>
              <option value="" disabled>
                {t("pickCategory")}
              </option>
              {FREELANCER_CATEGORIES.map((key) => (
                <option key={key} value={key}>
                  {tCategories(key)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t("description")} htmlFor={id("description")} error={descriptionError}>
            <TextArea id={id("description")} name="description" rows={8} dir="auto" placeholder={tServices("descriptionPlaceholder")} maxLength={SERVICE_DESCRIPTION_MAX} value={description} onChange={(event) => setDescription(event.target.value)} {...invalidProps(id("description"), descriptionError)} />
          </Field>
        </SectionCard>

        <SectionCard icon={Images} title={tServices("pictures")}>
          <Field label={t("cover")} htmlFor={id("coverPath")} note={tServices("coverNote")} error={coverError}>
            <CoverPicker id={id("coverPath")} name="coverPath" uploads={cover} {...invalidProps(id("coverPath"), coverError)} />
          </Field>
          <Field label={t("gallery")} htmlFor={id("galleryPaths")} hint={tUploads("count", { count: gallery.uploads.length, max: FREELANCER_MAX_IMAGES })} error={galleryProblem}>
            <GalleryPicker id={id("galleryPaths")} name="galleryPaths" uploads={gallery} {...invalidProps(id("galleryPaths"), galleryProblem)} />
          </Field>
        </SectionCard>

        <SectionCard icon={Tag} title={tServices("priceAndVisibility")}>
          <FieldRow>
            <Field label={t("price")} htmlFor={id("priceFrom")} hint={tCommon("optional")} note={t("priceNote")} error={priceError}>
              <TextInput id={id("priceFrom")} name="priceFrom" inputMode="decimal" autoComplete="off" dir="ltr" maxLength={20} value={price} onChange={(event) => setPrice(event.target.value)} className="rtl:text-right" {...invalidProps(id("priceFrom"), priceError)} />
            </Field>
            <Field label={t("currency")} htmlFor={id("currency")}>
              <SelectInput id={id("currency")} name="currency" value={currency} onChange={(event) => setCurrency(event.target.value as FreelancerCurrency)}>
                {FREELANCER_CURRENCIES.map((key) => (
                  <option key={key} value={key}>
                    {tCurrencies(key)}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </FieldRow>
          <Toggle label={tCommon("visible")} checked={visible} onChange={(event) => setVisible(event.target.checked)} />
        </SectionCard>

        <ActionErrorNote error={result?.error} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending || uploading} aria-busy={pending} className="max-[600px]:w-full">
            {pending ? tCommon("saving") : !service ? tServices("send") : service.state === "rejected" ? tServices("sendAgain") : tCommon("save")}
          </Button>
          {uploading && <span className="text-xs text-(--s-subtle)">{tUploads("wait")}</span>}
        </div>
      </form>
    </WithPreview>
  );
}
