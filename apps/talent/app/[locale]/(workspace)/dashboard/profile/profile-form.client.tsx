"use client";

import { useState } from "react";
import { MessageCircle, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  FREELANCER_BIO_MAX,
  FREELANCER_CITY_MAX,
  FREELANCER_EMAIL_MAX,
  FREELANCER_JOB_MAX,
  FREELANCER_JOB_MIN,
  FREELANCER_LANGUAGES,
  FREELANCER_MAX_SKILLS,
  FREELANCER_NAME_MAX,
  FREELANCER_NAME_MIN,
  FREELANCER_SKILL_MAX,
  FREELANCER_USERNAME_MAX,
  FREELANCER_USERNAME_MIN,
  freelancerProfileSchema,
} from "@workspace/lib/freelancers";
import type { OwnFreelancer } from "@workspace/lib/freelancers/server";
import { saveProfile } from "@/actions/profile";
import { ActionErrorNote } from "@/components/action-error.client";
import { CoverPicker, PhotoPicker, uploadSrc, useUploadProblem } from "@/components/image-picker.client";
import { Button, Field, FieldRow, invalidProps, SectionCard, SelectInput, TextArea, TextInput, Toggle } from "@/components/ui";
import { PhoneField } from "@/components/ui/phone-field.client";
import { WithPreview } from "@/components/ui/with-preview";
import type { CountryOption } from "@/lib/countries.server";
import { addSkills } from "@/lib/skills.lib";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { useUploads } from "@/lib/use-uploads.client";
import { FreelancerCard } from "./freelancer-card";
import { SkillsInput } from "./skills-input.client";

/** The number, "" when the field is empty, or a text the server refuses: a wrong number must never be dropped without a word. */
const phoneAnswer = (typed: string, number: string) => number || (typed.trim() ? "?" : "");

export function ProfileForm({ freelancer, countries }: { freelancer: OwnFreelancer; countries: CountryOption[] }) {
  const t = useTranslations("fields");
  const tProfile = useTranslations("profile");
  const tCommon = useTranslations("common");
  const tInvalid = useTranslations("invalid");
  const tUploads = useTranslations("uploads");
  const tErrors = useTranslations("errors");
  const tLanguages = useTranslations("languages");
  const { id, isWrong, accepts, onInput } = useFields();
  const photo = useUploads({ saved: freelancer.photoPath ? [freelancer.photoPath] : [], max: 1, kind: "avatar" });
  const photoProblem = useUploadProblem(photo);
  const cover = useUploads({ saved: freelancer.coverPath ? [freelancer.coverPath] : [], max: 1, kind: "photo" });
  const coverProblem = useUploadProblem(cover);
  const [displayName, setDisplayName] = useState(freelancer.displayName);
  const [jobTitle, setJobTitle] = useState(freelancer.jobTitle);
  const [country, setCountry] = useState(freelancer.country ?? "EG");
  const [city, setCity] = useState(freelancer.city);
  const [available, setAvailable] = useState(freelancer.isAvailable);
  const [bio, setBio] = useState(freelancer.bio);
  const [skills, setSkills] = useState(freelancer.skills);
  const [whatsapp, setWhatsapp] = useState(freelancer.whatsapp ?? "");
  const [phone, setPhone] = useState(freelancer.phone ?? "");
  const { pending, result, run } = useServerAction(saveProfile, { error: "generic" }, (answer) => {
    if (!answer.error) toast.success(tProfile("saved"));
  });

  const uploading = photo.uploading || cover.uploading;

  const submit = onSubmitFields((field, form) => {
    // A skill still in the box counts too: on an iPhone, tapping Save doesn't leave the box first.
    const allSkills = addSkills(skills, field("skills"));
    setSkills(allSkills);
    const input = {
      displayName,
      jobTitle,
      country,
      bio,
      skills: allSkills,
      photoPath: photo.paths[0] ?? null,
      coverPath: cover.paths[0] ?? null,
      username: field("username"),
      city,
      languages: FREELANCER_LANGUAGES.filter((code) => field(`language-${code}`) !== ""),
      isAvailable: available,
      whatsapp: phoneAnswer(field("whatsapp"), whatsapp),
      phone: phoneAnswer(field("phone"), phone),
      telegram: field("telegram"),
      contactEmail: field("contactEmail"),
    };
    if (accepts(freelancerProfileSchema, input, form)) run(input);
  });
  const error = (name: Parameters<typeof tInvalid>[0], values?: Record<string, number>) => isWrong(name) && tInvalid(name, values);
  const nameError = error("displayName", { min: FREELANCER_NAME_MIN, max: FREELANCER_NAME_MAX });
  const usernameError = error("username", { min: FREELANCER_USERNAME_MIN, max: FREELANCER_USERNAME_MAX }) || (result?.error === "username_taken" && tErrors("username_taken"));
  const cityError = error("city", { max: FREELANCER_CITY_MAX });
  const jobError = error("jobTitle", { min: FREELANCER_JOB_MIN, max: FREELANCER_JOB_MAX });
  const bioError = error("bio", { max: FREELANCER_BIO_MAX });
  const skillsError = error("skills", { max: FREELANCER_SKILL_MAX });
  const whatsappError = error("whatsapp");
  const phoneError = error("phone");
  const telegramError = error("telegram");
  const emailError = error("contactEmail");

  return (
    <WithPreview
      title={tProfile("preview")}
      preview={<FreelancerCard name={displayName.trim()} jobTitle={jobTitle.trim()} place={[city.trim(), countries.find((option) => option.code === country)?.name].filter(Boolean).join(tCommon("comma"))} available={available} bio={bio.trim()} skills={skills} photo={uploadSrc(photo.uploads.at(-1))} />}
    >
      <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-(--s-gap-page)">
        <SectionCard icon={UserRound} title={tProfile("about")}>
          <Field label={t("photo")} htmlFor={id("photoPath")} note={t("photoNote")} error={photoProblem}>
            <PhotoPicker id={id("photoPath")} name="photoPath" uploads={photo} person={displayName.trim()} {...invalidProps(id("photoPath"), photoProblem)} />
          </Field>
          <FieldRow>
            <Field label={t("name")} htmlFor={id("displayName")} note={t("nameNote")} error={nameError}>
              <TextInput id={id("displayName")} name="displayName" autoComplete="name" maxLength={FREELANCER_NAME_MAX} value={displayName} onChange={(event) => setDisplayName(event.target.value)} {...invalidProps(id("displayName"), nameError)} />
            </Field>
            <Field label={t("jobTitle")} htmlFor={id("jobTitle")} error={jobError}>
              <TextInput id={id("jobTitle")} name="jobTitle" autoComplete="organization-title" placeholder={t("jobTitlePlaceholder")} maxLength={FREELANCER_JOB_MAX} value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} {...invalidProps(id("jobTitle"), jobError)} />
            </Field>
          </FieldRow>
          <Field label={t("username")} htmlFor={id("username")} note={t("usernameNote")} error={usernameError}>
            <TextInput id={id("username")} name="username" dir="ltr" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={FREELANCER_USERNAME_MAX} defaultValue={freelancer.username} className="rtl:text-right" {...invalidProps(id("username"), usernameError)} />
          </Field>
          <FieldRow>
            <Field label={t("country")} htmlFor={id("country")} error={error("country")}>
              <SelectInput id={id("country")} name="country" autoComplete="country" value={country} onChange={(event) => setCountry(event.target.value)}>
                {countries.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label={t("city")} htmlFor={id("city")} hint={tCommon("optional")} error={cityError}>
              <TextInput id={id("city")} name="city" autoComplete="address-level2" maxLength={FREELANCER_CITY_MAX} value={city} onChange={(event) => setCity(event.target.value)} {...invalidProps(id("city"), cityError)} />
            </Field>
          </FieldRow>
          <Field label={t("bio")} htmlFor={id("bio")} hint={tCommon("optional")} error={bioError}>
            <TextArea id={id("bio")} name="bio" rows={6} dir="auto" placeholder={t("bioPlaceholder")} maxLength={FREELANCER_BIO_MAX} value={bio} onChange={(event) => setBio(event.target.value)} {...invalidProps(id("bio"), bioError)} />
          </Field>
          <Field label={t("skills")} htmlFor={id("skills")} hint={tCommon("optional")} note={t("skillsNote", { max: FREELANCER_MAX_SKILLS })} error={skillsError}>
            <SkillsInput id={id("skills")} name="skills" skills={skills} onChange={setSkills} {...invalidProps(id("skills"), skillsError)} />
          </Field>
          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 flex w-full items-baseline justify-between gap-2 text-(length:--s-fs-md) font-bold text-(--s-text)">
              {t("languages")}
              <small className="text-xs font-medium text-(--s-faint)">{tCommon("optional")}</small>
            </legend>
            <div className="flex flex-wrap gap-2">
              {FREELANCER_LANGUAGES.map((code) => (
                <label
                  key={code}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 text-[13px] font-semibold text-(--s-body) transition-colors duration-150 has-checked:border-(--s-primary) has-checked:bg-primary-soft has-checked:text-primary-ink"
                >
                  <input type="checkbox" name={`language-${code}`} defaultChecked={freelancer.languages.includes(code)} className="size-4 accent-(--s-primary)" />
                  {tLanguages(code)}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label={t("profileCover")} htmlFor={id("coverPath")} hint={tCommon("optional")} note={t("profileCoverNote")} error={coverProblem}>
            <CoverPicker id={id("coverPath")} name="coverPath" uploads={cover} wide {...invalidProps(id("coverPath"), coverProblem)} />
          </Field>
          <Toggle label={t("available")} checked={available} onChange={(event) => setAvailable(event.target.checked)} />
        </SectionCard>

        <SectionCard icon={MessageCircle} title={tProfile("contact")} description={tProfile("contactDescription")}>
          <FieldRow>
            <Field label={t("whatsapp")} htmlFor={id("whatsapp")} error={whatsappError}>
              <PhoneField id={id("whatsapp")} name="whatsapp" defaultCountry={country} defaultValue={whatsapp} onValueChange={setWhatsapp} {...invalidProps(id("whatsapp"), whatsappError)} />
            </Field>
            <Field label={t("phone")} htmlFor={id("phone")} hint={tCommon("optional")} error={phoneError}>
              <PhoneField id={id("phone")} name="phone" defaultCountry={country} defaultValue={phone} onValueChange={setPhone} {...invalidProps(id("phone"), phoneError)} />
            </Field>
            <Field label={t("telegram")} htmlFor={id("telegram")} hint={tCommon("optional")} error={telegramError}>
              <TextInput id={id("telegram")} name="telegram" dir="ltr" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={t("telegramPlaceholder")} defaultValue={freelancer.telegram ?? ""} className="rtl:text-right" {...invalidProps(id("telegram"), telegramError)} />
            </Field>
            <Field label={t("contactEmail")} htmlFor={id("contactEmail")} hint={tCommon("optional")} error={emailError}>
              <TextInput id={id("contactEmail")} name="contactEmail" type="email" dir="ltr" autoComplete="email" maxLength={FREELANCER_EMAIL_MAX} defaultValue={freelancer.contactEmail ?? ""} className="rtl:text-right" {...invalidProps(id("contactEmail"), emailError)} />
            </Field>
          </FieldRow>
        </SectionCard>

        <ActionErrorNote result={result} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending || uploading} aria-busy={pending} className="max-[600px]:w-full">
            {pending ? tCommon("saving") : tCommon("save")}
          </Button>
          {uploading && <span className="text-xs text-(--s-subtle)">{tUploads("wait")}</span>}
        </div>
      </form>
    </WithPreview>
  );
}
