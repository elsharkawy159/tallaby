import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";
import { isProActive } from "@workspace/lib/billing";
import { getStaffSeatUsage, listStoreStaff } from "@workspace/lib/staff/server";
import { Note, SectionCard } from "@/components/seller-ui";
import { loadSeller } from "@/lib/auth/require-seller.server";
import { isStaffTableMissing } from "@/lib/staff/staff-access.lib";
import { loadStorePageAccess } from "@/lib/stores/store-page.server";
import { StaffManager } from "./staff.client";
import type { StaffMemberView } from "./staff.dto";

/**
 * Store settings › Staff (ROADMAP.md F-09c): the store's members and the
 * account's seats. Owner only: loadStorePageAccess is requireStore's page
 * variant, so a staff member or anyone else gets a 404. Never cached (rule 8).
 * Until migration 0212 is applied the page says it isn't available yet.
 */
export async function StaffData({ storeId }: { storeId: string }) {
  const store = await loadStorePageAccess(storeId);
  const t = await getTranslations("storeStaff");

  let members: StaffMemberView[];
  let seats: { used: number; max: number };
  try {
    // sellers.id = the owner's account (rule 5); the plan that applies now.
    const account = await loadSeller(store.sellerId);
    const plan = account && isProActive(account) ? "pro" : "free";
    const [list, usage] = await Promise.all([listStoreStaff(store.sellerId, store.id), getStaffSeatUsage(store.sellerId, plan)]);
    members = list.ok ? list.members.map(({ id, email, name, role, status }) => ({ id, email, name, role, status })) : [];
    seats = usage;
  } catch (error) {
    if (!isStaffTableMissing(error)) throw error;
    return (
      <SectionCard icon={Users} title={t("title")} description={t("description")}>
        <Note tone="amber">{t("unavailable")}</Note>
      </SectionCard>
    );
  }

  return <StaffManager storeId={store.id} readOnly={store.status !== "active"} members={members} seats={seats} />;
}
