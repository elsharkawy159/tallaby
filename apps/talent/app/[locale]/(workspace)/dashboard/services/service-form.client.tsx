"use client";

import { useState } from "react";
import { AlertCircle, HelpCircle, Images, Package, Plus, Tag, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  FREELANCER_CURRENCIES,
  FREELANCER_MAX_IMAGES,
  freelancerPrice,
  freelancerServiceSchema,
  latinDigits,
  SERVICE_ANSWER_MAX,
  SERVICE_DELIVERY_DAYS_MAX,
  SERVICE_DESCRIPTION_MAX,
  SERVICE_DESCRIPTION_MIN,
  SERVICE_MAX_FAQS,
  SERVICE_QUESTION_MAX,
  SERVICE_REVISIONS_MAX,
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

export type CategoryOption = { key: FreelancerCategory; name: string };

/** Null when empty. What isn't a number becomes NaN, which the schema refuses. */
const typedNumber = (typed: string) => (typed.trim() ? Number(latinDigits(typed.trim())) : null);

let added = 0;
const newFaq = (faq = { q: "", a: "" }) => ({ ...faq, key: ++added });

const typedPrice = (saved: string | null | undefined) => (saved ?? "").replace(/\.00$/, "");

export function ServiceForm({ id: givenId, service, person, categories }: { id: string; /** Null for a new one. */ service: OwnService | null; person: { name: string; photo: string | null }; categories: CategoryOption[] }) {
  const t = useTranslations("fields");
  const tServices = useTranslations("services");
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
  const [faqs, setFaqs] = useState(() => (saved?.faqs ?? []).map(newFaq));
  const [visible, setVisible] = useState(service?.isVisible ?? true);
  const approved = service !== null && service.state !== "in_review" && service.state !== "rejected";
  const { pending, result, run } = useServerAction(saveService, { error: "generic" }, (answer) => {
    if (answer.error !== null) return;
    toast.success(tServices(!answer.sent ? "saved" : approved ? "editSent" : "sent"));
    router.push("/dashboard/services");
  });
  const uploading = cover.uploading || gallery.uploading;

  const submit = onSubmitFields((field, form) => {
    const input = { title, category: category as FreelancerCategory, description, coverPath: cover.paths[0] ?? "", galleryPaths: gallery.paths, priceFrom: price, currency, isVisible: visible, deliveryDays: typedNumber(field("deliveryDays")), revisions: typedNumber(field("revisions")), faqs: faqs.filter(({ q, a }) => q.trim() || a.trim()).map(({ q, a }) => ({ q, a })) };
    if (accepts(freelancerServiceSchema, input, form)) run(serviceId, input);
  });
  const error = (name: Parameters<typeof tInvalid>[0], values?: Record<string, number>) => isWrong(name) && tInvalid(name, values);
  const titleError = error("title", { min: SERVICE_TITLE_MIN, max: SERVICE_TITLE_MAX });
  const categoryError = error("category");
  const descriptionError = error("description", { min: SERVICE_DESCRIPTION_MIN, max: SERVICE_DESCRIPTION_MAX });
  const coverError = coverProblem ?? (cover.uploads.length === 0 && error("coverPath"));
  const priceError = error("priceFrom");
  const daysError = error("deliveryDays", { max: SERVICE_DELIVERY_DAYS_MAX });
  const revisionsError = error("revisions", { max: SERVICE_REVISIONS_MAX });
  const changeFaq = (key: number, change: { q?: string; a?: string }) => setFaqs((all) => all.map((faq) => (faq.key === key ? { ...faq, ...change } : faq)));
  const shownPrice = freelancerServiceSchema.shape.priceFrom.safeParse(price).data ?? null;

  return (
    <WithPreview
      title={tServices("preview")}
      preview={
        <ServiceCard
          title={title.trim()}
          category={categories.find((option) => option.key === category)?.name ?? null}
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
              {categories.map(({ key, name }) => (
                <option key={key} value={key}>
                  {name}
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

        <SectionCard icon={HelpCircle} title={tServices("faqs")} description={tServices("faqsNote")}>
          {faqs.map((faq, index) => (
            <div key={faq.key} className="flex flex-col gap-2 border-b border-(--s-line-soft) pb-4 last:border-b-0">
              <Field
                label={tServices("question", { number: index + 1 })}
                htmlFor={id(`q${faq.key}`)}
                hint={
                  <button type="button" onClick={() => setFaqs((all) => all.filter(({ key }) => key !== faq.key))} className="-my-2.5 inline-flex min-h-10 cursor-pointer items-center gap-1.5 text-(--s-subtle) hover:text-destructive">
                    <Trash2 aria-hidden className="size-3.5" />
                    {tServices("removeQuestion")}
                    <span className="sr-only">{index + 1}</span>
                  </button>
                }
              >
                <TextInput id={id(`q${faq.key}`)} name="faqs" autoComplete="off" placeholder={tServices("questionPlaceholder")} maxLength={SERVICE_QUESTION_MAX} value={faq.q} onChange={(event) => changeFaq(faq.key, { q: event.target.value })} />
              </Field>
              <TextArea aria-label={tServices("answer", { number: index + 1 })} name="faqs" rows={3} dir="auto" placeholder={tServices("answerPlaceholder")} maxLength={SERVICE_ANSWER_MAX} value={faq.a} onChange={(event) => changeFaq(faq.key, { a: event.target.value })} className="min-h-20" />
            </div>
          ))}
          {isWrong("faqs") && (
            <p role="alert" className="text-xs font-semibold text-destructive">
              {tInvalid("faqs")}
            </p>
          )}
          {faqs.length < SERVICE_MAX_FAQS && (
            <Button variant="outline" size="sm" className="self-start" onClick={() => setFaqs((all) => [...all, newFaq()])}>
              <Plus aria-hidden />
              {tServices("addQuestion")}
            </Button>
          )}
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
          <FieldRow>
            <Field label={t("deliveryDays")} htmlFor={id("deliveryDays")} hint={tCommon("optional")} error={daysError}>
              <TextInput id={id("deliveryDays")} name="deliveryDays" inputMode="numeric" autoComplete="off" dir="ltr" maxLength={5} placeholder="7" defaultValue={service?.deliveryDays ?? ""} className="rtl:text-right" {...invalidProps(id("deliveryDays"), daysError)} />
            </Field>
            <Field label={t("revisions")} htmlFor={id("revisions")} hint={tCommon("optional")} error={revisionsError}>
              <TextInput id={id("revisions")} name="revisions" inputMode="numeric" autoComplete="off" dir="ltr" maxLength={5} placeholder="2" defaultValue={service?.revisions ?? ""} className="rtl:text-right" {...invalidProps(id("revisions"), revisionsError)} />
            </Field>
          </FieldRow>
          <Toggle label={tCommon("visible")} checked={visible} onChange={(event) => setVisible(event.target.checked)} />
        </SectionCard>

        <ActionErrorNote result={result} />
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
