"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ID_PHOTO_TYPES, idSides, idTypesFor, type IdType } from "@workspace/lib/identity";
import { identityFormSchema, uploadIdPhotos, type IdPhotos } from "@workspace/lib/identity/client";
import { PhotoSlot } from "@workspace/ui/components/photo-slot";
import { signIdPhotos, submitId, type IdentityError } from "@/actions/identity";
import { ActionErrorNote } from "@/components/action-error.client";
import { useRegionFocus } from "@/components/list-link.client";
import { Button, Field, FieldRow, invalidProps, SelectInput, TextInput } from "@/components/ui";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

/** Sends the photos first, then the form that names them. */
async function sendId(legalName: string, idType: IdType, files: IdPhotos): Promise<{ error: IdentityError | null }> {
  const uploaded = await uploadIdPhotos(idType, files, signIdPhotos);
  return uploaded.error === null ? submitId({ checkId: uploaded.checkId, legalName, idType, photos: uploaded.photos }) : { error: uploaded.error };
}

export function IdentityForm() {
  const t = useTranslations("payouts.identity");
  const { id, isWrong, accepts, onInput } = useFields();
  const [idType, setIdType] = useState<IdType>("national_id");
  const [files, setFiles] = useState<IdPhotos>({});
  const region = useRegionFocus();
  const { pending, result, run } = useServerAction(sendId, { error: "generic" }, ({ error }) => {
    if (error) return;
    toast.success(t("sent"));
    region.focus();
  });

  const submit = onSubmitFields((field, form) => {
    const legalName = field("legalName");
    if (!accepts(identityFormSchema(idType), { legalName, ...files }, form)) return;
    region.hold(form);
    run(legalName, idType, files);
  });
  const nameError = isWrong("legalName") && t("invalid.legalName");

  return (
    <form method="post" noValidate onSubmit={submit} onInput={onInput} className="flex flex-col gap-4">
      <FieldRow>
        <Field label={t("legalName")} htmlFor={id("legalName")} note={t("legalNameNote")} error={nameError}>
          <TextInput id={id("legalName")} name="legalName" autoComplete="name" maxLength={200} {...invalidProps(id("legalName"), nameError)} />
        </Field>
        <Field label={t("type")} htmlFor={id("idType")}>
          <SelectInput
            id={id("idType")}
            name="idType"
            value={idType}
            disabled={pending}
            onChange={(event) => {
              setIdType(event.target.value as IdType);
              setFiles({});
            }}
          >
            {idTypesFor("partners").map((type) => (
              <option key={type} value={type}>
                {t(type as "passport")}
              </option>
            ))}
          </SelectInput>
        </Field>
      </FieldRow>
      <FieldRow>
        {idSides(idType).map((side) => {
          const error = isWrong(side) && !files[side] && t("invalid.photo");
          return (
            <Field key={`${idType}-${side}`} label={t(idType === "passport" ? "passportPage" : side)} htmlFor={id(side)} error={error}>
              <PhotoSlot
                id={id(side)}
                name={side}
                accept={ID_PHOTO_TYPES.join(",")}
                disabled={pending}
                file={files[side]}
                onPick={(file) => setFiles((now) => ({ ...now, [side]: file }))}
                labels={{ pick: t("pick"), change: t("change"), formats: t("formats") }}
                {...invalidProps(id(side), error)}
              />
            </Field>
          );
        })}
      </FieldRow>
      <ActionErrorNote error={result?.error} />
      <Button type="submit" disabled={pending} aria-busy={pending} className="self-start">
        {t(pending ? "sending" : "submit")}
      </Button>
      <p className="text-xs text-pretty text-(--s-subtle)">{t("privacy")}</p>
    </form>
  );
}
