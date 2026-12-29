"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { Field, Modal, SellerButton, TextInput } from "@/components/seller-ui";
import { AccessFields, roleAccess, type MemberAccess } from "./access-fields.client";
import type { StaffMemberView } from "./staff.dto";

/** Invite someone, or change what a member can do. Mounted only while open, so it always starts from the saved access. */
export function MemberDialog({
  member,
  pending,
  onSubmit,
  onClose,
}: {
  /** Null: a new person. */
  member: StaffMemberView | null;
  pending: boolean;
  onSubmit: (value: MemberAccess & { email: string }) => void;
  onClose: () => void;
}) {
  const t = useTranslations("storeStaff");
  const ids = useId();
  const [email, setEmail] = useState("");
  const [access, setAccess] = useState<MemberAccess>(member ? { role: member.role, switches: member.switches } : roleAccess("orders"));

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      width={680}
      title={member ? t("editTitle") : t("invite")}
      description={member ? <bdi>{member.name ?? member.email}</bdi> : t("inviteDescription")}
      footer={
        <>
          <SellerButton variant="outline" type="button" onClick={onClose} disabled={pending}>
            {t("cancel")}
          </SellerButton>
          <SellerButton type="submit" form={`${ids}-form`} disabled={pending || access.switches.length === 0 || (!member && email.trim() === "")}>
            {pending && <LoaderCircle className="animate-spin" aria-hidden />}
            {member ? t("save") : t("sendInvite")}
          </SellerButton>
        </>
      }
    >
      <form
        id={`${ids}-form`}
        className="flex max-h-[62dvh] flex-col gap-5 overflow-y-auto p-1"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({ ...access, email });
        }}
      >
        {!member && (
          <Field label={t("email")} htmlFor={`${ids}-email`}>
            <TextInput
              id={`${ids}-email`}
              type="email"
              inputMode="email"
              autoComplete="off"
              dir="ltr"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("emailPlaceholder")}
              disabled={pending}
            />
          </Field>
        )}
        <AccessFields value={access} onChange={setAccess} disabled={pending} />
      </form>
    </Modal>
  );
}
