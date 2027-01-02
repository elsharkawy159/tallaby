"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BadgeCheck, Clock, IdCard, Info, LoaderCircle, ShieldAlert } from "lucide-react";

import { ID_PHOTO_TYPES, idSides, idTypesFor, type IdSide, type IdType } from "@workspace/lib/identity";
import { identityFormSchema, uploadIdPhotos, type IdPhotos } from "@workspace/lib/identity/client";
import type { TallabyPayKycStatus } from "@workspace/lib/tallaby-pay";
import { PhotoSlot } from "@workspace/ui/components/photo-slot";
import { useRouter } from "@/i18n/navigation";
import { Field, FieldRow, Note, OptionCard, OptionCards, SectionCard, SellerButton, Tag, TextInput } from "@/components/seller-ui";
import { signKycPhotos, submitKyc } from "./earnings.server";

type FieldName = "legalName" | IdSide;

const PHOTO_LABELS = {
  national_id: { front: "front", back: "back" },
  passport: { front: "passport", back: "back" },
  commercial_register: { front: "commercialRegister", back: "back" },
} as const satisfies Record<IdType, Record<IdSide, string>>;

/**
 * The account's identity check before the first withdrawal (owner
 * 2026-11-18, design §14 Q6). It belongs to the seller account, so one check
 * covers every store. A Tallaby admin verifies or rejects it.
 */
export function KycCard({
  storeId,
  status,
  legalName,
  idType,
  rejectionReason,
}: {
  storeId: string;
  status: TallabyPayKycStatus | null;
  legalName: string | null;
  idType: IdType | null;
  rejectionReason: string | null;
}) {
  const t = useTranslations("tallabyPayEarnings.kyc");
  const tErrors = useTranslations("tallabyPayEarnings.errors");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(legalName ?? "");
  const [type, setType] = useState<IdType>(idType ?? "national_id");
  const [files, setFiles] = useState<IdPhotos>({});
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  if (status === "verified") {
    return (
      <SectionCard
        icon={BadgeCheck}
        tone="success"
        title={
          <>
            {t("title")}
            <Tag tone="success">{t("status.verified")}</Tag>
          </>
        }
        description={t("verifiedDescription", { name: legalName ?? "" })}
      />
    );
  }

  if (status === "submitted") {
    return (
      <SectionCard
        icon={Clock}
        tone="accent"
        title={
          <>
            {t("title")}
            <Tag tone="warning">{t("status.submitted")}</Tag>
          </>
        }
        description={t("submittedDescription", { name: legalName ?? "" })}
      />
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = identityFormSchema(type).safeParse({ legalName: name, ...files });
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as FieldName;
        next[field] = t(field === "legalName" ? "fieldErrors.legalName" : "fieldErrors.photo");
      }
      setErrors(next);
      return;
    }
    setErrors({});
    startTransition(async () => {
      const uploaded = await uploadIdPhotos(type, files, (photos) => signKycPhotos(storeId, photos));
      const { error } =
        uploaded.error === null ? await submitKyc(storeId, { checkId: uploaded.checkId, legalName: name, idType: type, photos: uploaded.photos }) : uploaded;
      if (error) {
        setFormError(tErrors(error));
        return;
      }
      setFiles({});
      toast.success(t("submitted"));
      router.refresh();
    });
  };

  return (
    <SectionCard
      id="kyc"
      icon={status === "rejected" ? ShieldAlert : IdCard}
      tone={status === "rejected" ? "danger" : "primary"}
      title={
        <>
          {t("title")}
          {status === "rejected" ? <Tag tone="danger">{t("status.rejected")}</Tag> : <Tag tone="muted">{t("status.required")}</Tag>}
        </>
      }
      description={t("description")}
    >
      {status === "rejected" && (
        <Note tone="danger" icon={Info}>
          {rejectionReason ? t("rejectedWithReason", { reason: rejectionReason }) : t("rejected")}
        </Note>
      )}
      <form onSubmit={submit} noValidate>
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <legend className="sr-only">{t("title")}</legend>
          <Field label={t("fields.legalName")} htmlFor="kyc-legal-name" note={t("legalNameNote")} error={errors.legalName} required>
            <TextInput
              id="kyc-legal-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={200}
              aria-invalid={errors.legalName ? true : undefined}
              data-clarity-mask="true"
            />
          </Field>
          <OptionCards role="radiogroup" aria-label={t("fields.idType")} className="grid-cols-1">
            {idTypesFor("tallaby_pay").map((value) => (
              <OptionCard
                key={value}
                name="kyc-id-type"
                value={value}
                checked={type === value}
                onChange={() => {
                  setType(value);
                  setFiles({});
                  setErrors({});
                }}
                title={t(`idTypes.${value}`)}
              />
            ))}
          </OptionCards>
          <FieldRow>
            {idSides(type).map((side) => (
              <Field key={`${type}-${side}`} label={t(`fields.${PHOTO_LABELS[type][side]}`)} htmlFor={`kyc-${side}`} error={errors[side]} required>
                <PhotoSlot
                  id={`kyc-${side}`}
                  name={side}
                  accept={ID_PHOTO_TYPES.join(",")}
                  file={files[side]}
                  onPick={(file) => {
                    setFiles((now) => ({ ...now, [side]: file }));
                    setErrors((now) => ({ ...now, [side]: undefined }));
                  }}
                  labels={{ pick: t("photo.pick"), change: t("photo.change"), formats: t("photo.formats") }}
                  aria-invalid={errors[side] ? true : undefined}
                />
              </Field>
            ))}
          </FieldRow>
          {formError && (
            <Note tone="danger" icon={Info}>
              <span role="alert">{formError}</span>
            </Note>
          )}
          <SellerButton type="submit" variant="solid" disabled={pending}>
            {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <IdCard aria-hidden />}
            {t(pending ? "sending" : "submit")}
          </SellerButton>
          <p className="text-pretty text-xs leading-[1.7] text-(--s-subtle)">{t("privacy")}</p>
        </fieldset>
      </form>
    </SectionCard>
  );
}
