"use client";

import { useState } from "react";
import { Banknote, BriefcaseBusiness, MapPin } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  addDays,
  FREELANCER_CITY_MAX,
  FREELANCER_CURRENCIES,
  FREELANCER_SKILL_MAX,
  JOB_BUDGETS,
  JOB_DAYS_MAX,
  JOB_DESCRIPTION_MAX,
  JOB_DESCRIPTION_MIN,
  JOB_LEVELS,
  JOB_MAX_SKILLS,
  JOB_OPEN_DAYS_DEFAULT,
  JOB_OPEN_DAYS_MAX,
  JOB_PLACES,
  JOB_TITLE_MAX,
  JOB_TITLE_MIN,
  TALENT_MAX_FILES,
  talentJobSchema,
  talentToday,
  type FreelancerCurrency,
  type JobBudget,
  type JobLevel,
  type JobPlace,
  type TalentFile,
} from "@workspace/lib/freelancers";
import type { OwnJob } from "@workspace/lib/freelancers/server";
import { askJobReview, saveJob } from "@/actions/jobs";
import { ActionErrorNote } from "@/components/action-error.client";
import { FilesField } from "@/components/file-picker.client";
import { RefusedText } from "@/components/refused-text.client";
import { SkillsInput } from "@/components/skills-input.client";
import { Button, Field, FieldRow, invalidProps, SectionCard, SelectInput, TextArea, TextInput, Toggle } from "@/components/ui";
import { PhoneField } from "@/components/ui/phone-field.client";
import { useRouter } from "@/i18n/navigation";
import { addSkills } from "@/lib/skills.lib";
import { phoneAnswer, typedNumber, typedPrice } from "@/lib/typed.lib";
import { useFiles } from "@/lib/use-files.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

type Props = { id: string; /** Null for a new one. */ job: (OwnJob & { files: TalentFile[] }) | null; categories: { key: string; name: string }[]; /** Empty for someone without a store. */ stores: { id: string; name: string }[] };

export function JobForm({ id: givenId, job, categories, stores }: Props) {
  const t = useTranslations("jobs");
  const tFields = useTranslations("fields");
  const tInvalid = useTranslations("invalid");
  const tCurrencies = useTranslations("currencies");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const { id, isWrong, accepts, onInput } = useFields();
  // A refresh of the page brings another id for a new job. This form keeps its first one.
  const [jobId] = useState(givenId);
  const [skills, setSkills] = useState(job?.skills ?? []);
  const files = useFiles(job?.files ?? [], TALENT_MAX_FILES);
  const [budgetType, setBudgetType] = useState<JobBudget>(job?.budgetType ?? "fixed");
  const [place, setPlace] = useState<JobPlace>(job?.workPlace ?? "remote");
  const [whatsappOn, setWhatsappOn] = useState(Boolean(job?.whatsapp));
  const [whatsapp, setWhatsapp] = useState(job?.whatsapp ?? "");
  const live = job?.status === "open" || job?.status === "paused";
  const { pending, result, run } = useServerAction(saveJob, { error: "generic" }, (answer) => {
    if (answer.error !== null) return;
    toast.success(t(live ? "saved" : answer.status === "draft" ? "savedDraft" : "publishedToast"));
    router.push(answer.status === "draft" ? "/dashboard/jobs" : `/dashboard/jobs/${jobId}`);
  });
  const today = talentToday();
  const lastDay = addDays(today, JOB_OPEN_DAYS_MAX);

  const submit = onSubmitFields((field, form, button) => {
    // A skill still in the box counts too: on an iPhone, tapping the button doesn't leave the box first.
    const allSkills = addSkills(skills, field("skills"), JOB_MAX_SKILLS);
    setSkills(allSkills);
    const input = {
      title: field("title"),
      category: field("category"),
      description: field("description"),
      skills: allSkills,
      budgetType,
      budgetMin: field("budgetMin"),
      budgetMax: field("budgetMax"),
      currency: field("currency") as FreelancerCurrency,
      durationDays: typedNumber(field("durationDays")),
      experience: field("experience") as JobLevel,
      workPlace: place,
      city: field("city"),
      applyUntil: field("applyUntil"),
      whatsapp: whatsappOn ? phoneAnswer(field("whatsapp"), whatsapp) : null,
      storeId: field("storeId") || null,
      fileIds: files.ids,
    };
    const dated = talentJobSchema.refine(({ applyUntil }) => applyUntil >= today && applyUntil <= lastDay, { path: ["applyUntil"] });
    if (accepts(dated, input, form)) run(jobId, input, live || button !== "draft");
  });
  const error = (name: Parameters<typeof tInvalid>[0], values?: Record<string, number>) => isWrong(name) && tInvalid(name, values);
  const titleError = error("title", { min: JOB_TITLE_MIN, max: JOB_TITLE_MAX });
  const categoryError = error("category");
  const descriptionError = error("description", { min: JOB_DESCRIPTION_MIN, max: JOB_DESCRIPTION_MAX });
  const skillsError = error("skills", { max: FREELANCER_SKILL_MAX });
  const minError = error("budgetMin");
  const maxError = error("budgetMax");
  const durationError = isWrong("durationDays") && tInvalid("deliveryDays", { max: JOB_DAYS_MAX });
  const cityError = isWrong("city") && tInvalid("jobCity", { max: FREELANCER_CITY_MAX });
  const untilError = error("applyUntil", { max: JOB_OPEN_DAYS_MAX });
  const whatsappError = error("whatsapp");
  const refused = result?.error === "text_blocked" && !live;

  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-(--s-gap-page)">
      <SectionCard icon={BriefcaseBusiness} title={t("about")}>
        <Field label={t("titleLabel")} htmlFor={id("title")} error={titleError}>
          <TextInput id={id("title")} name="title" autoComplete="off" placeholder={t("titlePlaceholder")} maxLength={JOB_TITLE_MAX} defaultValue={job?.title} {...invalidProps(id("title"), titleError)} />
        </Field>
        <Field label={tFields("category")} htmlFor={id("category")} error={categoryError}>
          <SelectInput id={id("category")} name="category" defaultValue={job?.category ?? ""} {...invalidProps(id("category"), categoryError)}>
            <option value="" disabled>
              {tFields("pickCategory")}
            </option>
            {categories.map(({ key, name }) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label={tFields("description")} htmlFor={id("description")} note={t("descriptionNote")} error={descriptionError}>
          <TextArea id={id("description")} name="description" rows={8} dir="auto" placeholder={t("descriptionPlaceholder")} maxLength={JOB_DESCRIPTION_MAX} defaultValue={job?.description} {...invalidProps(id("description"), descriptionError)} />
        </Field>
        <Field label={t("skills")} htmlFor={id("skills")} hint={tCommon("optional")} note={tFields("skillsNote", { max: JOB_MAX_SKILLS })} error={skillsError}>
          <SkillsInput id={id("skills")} name="skills" max={JOB_MAX_SKILLS} skills={skills} onChange={setSkills} {...invalidProps(id("skills"), skillsError)} />
        </Field>
        <FilesField files={files} />
      </SectionCard>

      <SectionCard icon={Banknote} title={t("budgetAndTime")}>
        <FieldRow>
          <Field label={t("budget")} htmlFor={id("budgetType")}>
            <SelectInput id={id("budgetType")} name="budgetType" value={budgetType} onChange={(event) => setBudgetType(event.target.value as JobBudget)}>
              {JOB_BUDGETS.map((key) => (
                <option key={key} value={key}>
                  {t(`budgets.${key}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={tFields("currency")} htmlFor={id("currency")}>
            <SelectInput id={id("currency")} name="currency" defaultValue={job?.currency ?? "EGP"}>
              {FREELANCER_CURRENCIES.map((key) => (
                <option key={key} value={key}>
                  {tCurrencies(key)}
                </option>
              ))}
            </SelectInput>
          </Field>
        </FieldRow>
        {budgetType !== "open" && (
          <FieldRow>
            <Field label={t(budgetType === "range" ? "budgetFrom" : "budgetAmount")} htmlFor={id("budgetMin")} error={minError}>
              <TextInput id={id("budgetMin")} name="budgetMin" inputMode="decimal" autoComplete="off" dir="ltr" maxLength={20} defaultValue={typedPrice(job?.budgetMin)} className="rtl:text-right" {...invalidProps(id("budgetMin"), minError)} />
            </Field>
            {budgetType === "range" && (
              <Field label={t("budgetTo")} htmlFor={id("budgetMax")} error={maxError}>
                <TextInput id={id("budgetMax")} name="budgetMax" inputMode="decimal" autoComplete="off" dir="ltr" maxLength={20} defaultValue={typedPrice(job?.budgetMax)} className="rtl:text-right" {...invalidProps(id("budgetMax"), maxError)} />
              </Field>
            )}
          </FieldRow>
        )}
        <FieldRow>
          <Field label={t("durationDays")} htmlFor={id("durationDays")} hint={tCommon("optional")} error={durationError}>
            <TextInput id={id("durationDays")} name="durationDays" inputMode="numeric" autoComplete="off" dir="ltr" maxLength={5} placeholder="14" defaultValue={job?.durationDays ?? ""} className="rtl:text-right" {...invalidProps(id("durationDays"), durationError)} />
          </Field>
          <Field label={t("applyUntil")} htmlFor={id("applyUntil")} note={t("applyUntilNote")} error={untilError}>
            <TextInput id={id("applyUntil")} name="applyUntil" type="date" min={today} max={lastDay} defaultValue={job?.applyUntil ?? addDays(today, JOB_OPEN_DAYS_DEFAULT)} {...invalidProps(id("applyUntil"), untilError)} />
          </Field>
        </FieldRow>
      </SectionCard>

      <SectionCard icon={MapPin} title={t("who")}>
        <FieldRow>
          <Field label={t("level")} htmlFor={id("experience")}>
            <SelectInput id={id("experience")} name="experience" defaultValue={job?.experience ?? "any"}>
              {JOB_LEVELS.map((key) => (
                <option key={key} value={key}>
                  {t(`levels.${key}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t("place")} htmlFor={id("workPlace")}>
            <SelectInput id={id("workPlace")} name="workPlace" value={place} onChange={(event) => setPlace(event.target.value as JobPlace)}>
              {JOB_PLACES.map((key) => (
                <option key={key} value={key}>
                  {t(`places.${key}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          {place === "on_site" && (
            <Field label={tFields("city")} htmlFor={id("city")} error={cityError}>
              <TextInput id={id("city")} name="city" autoComplete="address-level2" maxLength={FREELANCER_CITY_MAX} defaultValue={job?.city} {...invalidProps(id("city"), cityError)} />
            </Field>
          )}
          {stores.length > 0 && (
            <Field label={t("store")} htmlFor={id("storeId")} hint={tCommon("optional")} note={t("storeNote")}>
              <SelectInput id={id("storeId")} name="storeId" defaultValue={job?.storeId ?? ""}>
                <option value="">{t("noStore")}</option>
                {stores.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
          )}
        </FieldRow>
      </SectionCard>

      <SectionCard icon={WhatsAppIcon} title={t("whatsappTitle")} description={t("whatsappBody")}>
        <Toggle label={t("whatsappToggle")} checked={whatsappOn} onChange={(event) => setWhatsappOn(event.target.checked)} />
        {whatsappOn && (
          <Field label={tFields("whatsapp")} htmlFor={id("whatsapp")} note={t("whatsappNote")} error={whatsappError} className="max-w-[400px]">
            <PhoneField id={id("whatsapp")} name="whatsapp" defaultCountry="EG" defaultValue={whatsapp} onValueChange={setWhatsapp} {...invalidProps(id("whatsapp"), whatsappError)} />
          </Field>
        )}
      </SectionCard>

      {refused ? <RefusedText problem={result.problem ?? null} reason={null} ask={() => askJobReview(jobId)} /> : <ActionErrorNote result={result} client />}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || files.uploading} aria-busy={pending} className="max-[600px]:w-full">
          {pending ? tCommon("saving") : live ? tCommon("save") : t("publish")}
        </Button>
        {!live && (
          <Button type="submit" name="draft" variant="outline" disabled={pending || files.uploading} className="max-[600px]:w-full">
            {t("saveDraft")}
          </Button>
        )}
      </div>
    </form>
  );
}
