"use client";

import { useId, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Trash2, UserPlus, Users } from "lucide-react";
import { STAFF_ROLES, type StaffRole } from "@workspace/lib/staff";
import {
  Field,
  IconButton,
  Modal,
  NativeSelect,
  Note,
  Row,
  Rows,
  SectionCard,
  SellerButton,
  StatusBadge,
  Tag,
  TextInput,
} from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { addStaffMemberAction, changeStaffRoleAction, removeStaffMemberAction } from "./staff.server";
import type { StaffActionError, StaffMemberView } from "./staff.dto";

/** Store settings › Staff (ROADMAP.md F-09c): add by email and role, change a role, remove. Owner only. */
export function StaffManager({
  storeId,
  readOnly,
  members,
  seats,
}: {
  storeId: string;
  /** An archived or suspended store: no one can be added (roles and removals still work). */
  readOnly: boolean;
  members: StaffMemberView[];
  seats: { used: number; max: number };
}) {
  const t = useTranslations("storeStaff");
  const tRoles = useTranslations("staffRoles");
  const tHints = useTranslations("staffRoleHints");
  const router = useRouter();
  const ids = useId();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("orders");
  const [removing, setRemoving] = useState<StaffMemberView | null>(null);
  const [isPending, startTransition] = useTransition();
  const showError = (error: StaffActionError) => toast.error(t(`errors.${error}`, { max: seats.max }));
  const full = seats.used >= seats.max;

  const add = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await addStaffMemberAction(storeId, { email, role });
      if (!result.success) {
        showError(result.error);
        return;
      }
      toast.success(result.member.status === "active" ? t("addedActive") : t("addedPending"));
      setEmail("");
      router.refresh();
    });
  };

  const changeRole = (member: StaffMemberView, next: StaffRole) =>
    startTransition(async () => {
      const result = await changeStaffRoleAction(storeId, { staffId: member.id, role: next });
      if (!result.success) {
        showError(result.error);
        return;
      }
      if (result.changed) toast.success(t("roleChanged"));
      router.refresh();
    });

  const remove = (member: StaffMemberView) =>
    startTransition(async () => {
      const result = await removeStaffMemberAction(storeId, { staffId: member.id });
      setRemoving(null);
      if (!result.success) {
        showError(result.error);
        return;
      }
      toast.success(t("removed"));
      router.refresh();
    });

  return (
    <>
      <SectionCard
        icon={Users}
        title={t("title")}
        description={t("description")}
        action={<Tag>{t("seats", { used: seats.used, max: seats.max })}</Tag>}
      >
        {readOnly && <Note tone="amber">{t("readOnly")}</Note>}

        <form onSubmit={add} className="flex flex-col gap-3">
          <div className="grid grid-cols-[minmax(0,1fr)_220px] gap-3 max-[720px]:grid-cols-1">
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
                disabled={readOnly || isPending}
              />
            </Field>
            <Field label={t("role")} htmlFor={`${ids}-role`}>
              <NativeSelect
                id={`${ids}-role`}
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                disabled={readOnly || isPending}
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {tRoles(r)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <p className="text-pretty text-xs text-(--s-subtle)">{tHints(role)}</p>
          {full && <Note tone="amber">{t("seatsFull", { max: seats.max })}</Note>}
          <div>
            <SellerButton type="submit" disabled={readOnly || isPending || email.trim() === ""}>
              <UserPlus aria-hidden />
              {t("add")}
            </SellerButton>
          </div>
        </form>

        {members.length === 0 ? (
          <p className="text-sm text-(--s-subtle)">{t("empty")}</p>
        ) : (
          <Rows>
            {members.map((member) => (
              <Row
                key={member.id}
                title={
                  <>
                    <bdi>{member.name ?? member.email}</bdi>
                    {member.status === "pending" ? (
                      <StatusBadge tone="warning">{t("pending")}</StatusBadge>
                    ) : (
                      <StatusBadge tone="success">{t("active")}</StatusBadge>
                    )}
                  </>
                }
                description={member.name ? <bdi dir="ltr">{member.email}</bdi> : undefined}
                end={
                  <>
                    <NativeSelect
                      aria-label={t("roleOf", { email: member.email })}
                      value={member.role}
                      onChange={(e) => changeRole(member, e.target.value as StaffRole)}
                      disabled={isPending}
                      className="h-(--s-h-md) w-[170px] max-[600px]:w-[130px]"
                    >
                      {STAFF_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {tRoles(r)}
                        </option>
                      ))}
                    </NativeSelect>
                    <IconButton
                      type="button"
                      aria-label={t("removeOf", { email: member.email })}
                      title={t("remove")}
                      onClick={() => setRemoving(member)}
                      disabled={isPending}
                    >
                      <Trash2 />
                    </IconButton>
                  </>
                }
              />
            ))}
          </Rows>
        )}
      </SectionCard>

      <Modal
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("removeTitle")}
        description={removing ? t("removeDescription", { email: removing.email }) : undefined}
        footer={
          <>
            <SellerButton variant="outline" type="button" onClick={() => setRemoving(null)} disabled={isPending}>
              {t("cancel")}
            </SellerButton>
            <SellerButton type="button" variant="danger" onClick={() => removing && remove(removing)} disabled={isPending}>
              {t("remove")}
            </SellerButton>
          </>
        }
      />
    </>
  );
}
