"use client";

import { useState } from "react";
import { Images, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FREELANCER_MAX_IMAGES, freelancerWorkSchema, WORK_DESCRIPTION_MAX, WORK_LINK_MAX, WORK_TITLE_MAX, WORK_TITLE_MIN } from "@workspace/lib/freelancers";
import type { OwnWork } from "@workspace/lib/freelancers/server";
import { saveWork } from "@/actions/works";
import { ActionErrorNote } from "@/components/action-error.client";
import { CoverPicker, GalleryPicker, useUploadProblem } from "@/components/image-picker.client";
import { Button, Field, invalidProps, SectionCard, TextArea, TextInput } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { useUploads } from "@/lib/use-uploads.client";

export function WorkForm({ id: givenId, work }: { id: string; /** Null for a new one. */ work: OwnWork | null }) {
  const t = useTranslations("fields");
  const tPortfolio = useTranslations("portfolio");
  const tCommon = useTranslations("common");
  const tInvalid = useTranslations("invalid");
  const tUploads = useTranslations("uploads");
  const router = useRouter();
  const { id, isWrong, accepts, onInput } = useFields();
  // A refresh of the page brings another id for a new work. This form keeps its first one.
  const [workId] = useState(givenId);
  const cover = useUploads({ saved: work?.coverPath ? [work.coverPath] : [], max: 1, kind: "photo" });
  const gallery = useUploads({ saved: work?.imagePaths ?? [], max: FREELANCER_MAX_IMAGES, kind: "photo" });
  const coverProblem = useUploadProblem(cover);
  const galleryProblem = useUploadProblem(gallery);
  const { pending, result, run } = useServerAction(saveWork, { error: "generic" }, (answer) => {
    if (answer.error) return;
    toast.success(tPortfolio("saved"));
    router.push("/dashboard/portfolio");
  });
  const uploading = cover.uploading || gallery.uploading;

  const submit = onSubmitFields((field, form) => {
    const input = { title: field("title"), link: field("link"), description: field("description"), coverPath: cover.paths[0] ?? "", imagePaths: gallery.paths };
    if (accepts(freelancerWorkSchema, input, form)) run(workId, input);
  });
  const titleError = isWrong("title") && tInvalid("title", { min: WORK_TITLE_MIN, max: WORK_TITLE_MAX });
  const linkError = isWrong("link") && tInvalid("link");
  const descriptionError = isWrong("description") && tInvalid("descriptionMax", { max: WORK_DESCRIPTION_MAX });
  const coverError = coverProblem ?? (cover.uploads.length === 0 && isWrong("coverPath") && tInvalid("coverPath"));

  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-(--s-gap-page)">
      <SectionCard icon={Layers} title={tPortfolio("about")}>
        <Field label={tPortfolio("titleLabel")} htmlFor={id("title")} error={titleError}>
          <TextInput id={id("title")} name="title" autoComplete="off" placeholder={tPortfolio("titlePlaceholder")} maxLength={WORK_TITLE_MAX} defaultValue={work?.title} {...invalidProps(id("title"), titleError)} />
        </Field>
        <Field label={t("link")} htmlFor={id("link")} hint={tCommon("optional")} note={t("linkNote")} error={linkError}>
          <TextInput id={id("link")} name="link" type="url" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} dir="ltr" maxLength={WORK_LINK_MAX} defaultValue={work?.link ?? ""} className="rtl:text-right" {...invalidProps(id("link"), linkError)} />
        </Field>
        <Field label={t("description")} htmlFor={id("description")} hint={tCommon("optional")} error={descriptionError}>
          <TextArea id={id("description")} name="description" rows={5} dir="auto" placeholder={tPortfolio("descriptionPlaceholder")} maxLength={WORK_DESCRIPTION_MAX} defaultValue={work?.description} {...invalidProps(id("description"), descriptionError)} />
        </Field>
      </SectionCard>

      <SectionCard icon={Images} title={tPortfolio("pictures")}>
        <Field label={t("cover")} htmlFor={id("coverPath")} error={coverError}>
          <CoverPicker id={id("coverPath")} name="coverPath" uploads={cover} {...invalidProps(id("coverPath"), coverError)} />
        </Field>
        <Field label={t("gallery")} htmlFor={id("imagePaths")} hint={tUploads("count", { count: gallery.uploads.length, max: FREELANCER_MAX_IMAGES })} error={galleryProblem}>
          <GalleryPicker id={id("imagePaths")} name="imagePaths" uploads={gallery} {...invalidProps(id("imagePaths"), galleryProblem)} />
        </Field>
      </SectionCard>

      <ActionErrorNote error={result?.error} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || uploading} aria-busy={pending} className="max-[600px]:w-full">
          {tCommon(pending ? "saving" : "save")}
        </Button>
        {uploading && <span className="text-xs text-(--s-subtle)">{tUploads("wait")}</span>}
      </div>
    </form>
  );
}
