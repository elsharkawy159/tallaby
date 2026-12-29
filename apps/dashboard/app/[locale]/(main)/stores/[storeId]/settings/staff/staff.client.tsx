"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { SlidersHorizontal, Trash2, UserPlus, Users } from "lucide-react";
import { EmptyState, IconButton, Modal, Note, Row, Rows, SectionCard, SellerButton, StatusBadge, Tag } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import type { MemberAccess } from "./access-fields.client";
import { addStaffMemberAction, changeStaffAccessAction, removeStaffMemberAction } from "./staff.server";
import type { StaffActionError, StaffMemberView } from "./staff.dto";

/** The form loads on the first press: most visits only read the list. */
const MemberDialog = dynamic(() => import("./member-dialog.client").then((module) => module.MemberDialog), { ssr: false });

/** Store settings › Team members (ROADMAP.md F-09c, F-196): invite by email, change what a person can do, remove. Owner only. */
export function StaffManager({
  storeId,
  readOnly,
  members,
  seats,
}: {
  storeId: string;
  /** An archived or suspended store: no one can be added (changes and removals still work). */
  readOnly: boolean;
  members: StaffMemberView[];
  seats: { used: number; max: number };
}) {
  const t = useTranslations("storeStaff");
  const tRoles = useTranslations("staffRoles");
  const router = useRouter();
  const [editing, setEditing] = useState<StaffMemberView | "new" | null>(null);
  const [removing, setRemoving] = useState<StaffMemberView | null>(null);
  const [isPending, startTransition] = useTransition();
  const showError = (error: StaffActionError): void => {
    toast.error(t(`errors.${error}`, { max: seats.max }));
  };
  const full = seats.used >= seats.max;

  const save = (member: StaffMemberView | null, { email, role, switches }: MemberAccess & { email: string }) =>
    startTransition(async () => {
      if (member) {
        const result = await changeStaffAccessAction(storeId, { staffId: member.id, role, switches });
        if (!result.success) return showError(result.error);
        if (result.changed) toast.success(t("accessChanged"));
      } else {
        const result = await addStaffMemberAction(storeId, { email, role, switches });
        if (!result.success) return showError(result.error);
        toast.success(result.member.status === "active" ? t("addedActive") : t("addedPending"));
      }
      setEditing(null);
      router.refresh();
    });

  const remove = (member: StaffMemberView) =>
    startTransition(async () => {
      const result = await removeStaffMemberAction(storeId, { staffId: member.id });
      setRemoving(null);
      if (!result.success) return showError(result.error);
      toast.success(t("removed"));
      router.refresh();
    });

  const inviteButton = (
    <SellerButton type="button" disabled={readOnly || full || isPending} onClick={() => setEditing("new")}>
      <UserPlus aria-hidden />
      {t("invite")}
    </SellerButton>
  );

  return (
    <>
      <SectionCard icon={Users} title={t("seats", { used: seats.used, max: seats.max })} action={members.length > 0 ? inviteButton : undefined}>
        {readOnly && <Note tone="amber">{t("readOnly")}</Note>}
        {full && !readOnly && <Note tone="amber">{t("seatsFull", { max: seats.max })}</Note>}

        {members.length === 0 ? (
          <EmptyState icon={Users} title={t("empty")} description={t("emptyHint")} action={inviteButton} />
        ) : (
          <Rows>
            {members.map((member) => (
              <Row
                key={member.id}
                title={
                  <>
                    <bdi className="min-w-0 truncate">{member.name ?? member.email}</bdi>
                    <StatusBadge tone={member.status === "pending" ? "warning" : "success"}>{t(member.status)}</StatusBadge>
                  </>
                }
                description={
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {tRoles(member.role)}
                    {member.custom && <Tag tone="info">{t("access.custom")}</Tag>}
                    {member.name && (
                      <bdi dir="ltr" className="min-w-0 truncate">
                        {member.email}
                      </bdi>
                    )}
                  </span>
                }
                end={
                  <>
                    <IconButton type="button" aria-label={t("editOf", { email: member.email })} title={t("editTitle")} onClick={() => setEditing(member)} disabled={isPending}>
                      <SlidersHorizontal aria-hidden />
                    </IconButton>
                    <IconButton type="button" aria-label={t("removeOf", { email: member.email })} title={t("remove")} onClick={() => setRemoving(member)} disabled={isPending}>
                      <Trash2 aria-hidden />
                    </IconButton>
                  </>
                }
              />
            ))}
          </Rows>
        )}
      </SectionCard>

      {editing && (
        <MemberDialog
          member={editing === "new" ? null : editing}
          pending={isPending}
          onSubmit={(value) => save(editing === "new" ? null : editing, value)}
          onClose={() => setEditing(null)}
        />
      )}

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
