import {
  getSouqAdminProductState,
  getSouqAdminStoreState,
  SOUQ_STORE_REASON_MAX,
} from "@workspace/lib/souq/admin/server";
import { isAdminWriteRole } from "@workspace/lib/admin";
import { Panel, PanelBody, PanelHeader, Pill, dateTime, type PillTone } from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { SOUQ_STORE_LABELS, souqProductStateLabel, type SouqStateTone } from "./souq-admin.lib";
import { SouqProductButton, SouqStoreButton } from "./souq-admin.client";

const TONE: Record<SouqStateTone, PillTone> = { listed: "success", hidden: "danger", muted: "neutral" };

/** Admin's product page: the product's state on Tallaby Souq and the hide / show button (F-118h). */
export async function SouqProductControl({ productId }: { productId: string }) {
  const [state, admin] = await Promise.all([getSouqAdminProductState(productId).catch(() => null), getCurrentAdminUser()]);
  if (!state) return null;
  const { label, tone } = souqProductStateLabel(state);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-1.5">
      <span className="text-sm font-medium">Tallaby Souq</span>
      <Pill tone={TONE[tone]} className="whitespace-normal">
        {label}
      </Pill>
      {state.available && isAdminWriteRole(admin.role) ? (
        <SouqProductButton productId={productId} hiddenByAdmin={state.hiddenBy === "admin"} />
      ) : !state.available ? (
        <span className="text-xs text-muted-foreground">Needs migration 0195</span>
      ) : null}
    </div>
  );
}

/** Admin's store page: the store's state on Tallaby Souq and the hide / show button (F-118h). */
export async function SouqStoreCard({ storeId, canWrite }: { storeId: string; canWrite: boolean }) {
  const state = await getSouqAdminStoreState(storeId).catch(() => null);
  if (!state) return null;
  const hidden = state.hidden !== null;
  const listed = state.eligibility === "listed";
  // "Not eligible: the website is not published" as a badge and its reason.
  const why = SOUQ_STORE_LABELS[state.eligibility].replace(/^(Not eligible|Eligible): /, "");
  return (
    <Panel>
      <PanelHeader title="Tallaby Souq" description="Whether this store's products show on souq.tallaby.com." />
      <PanelBody className="items-start gap-2.5 text-sm">
        <Pill tone={hidden ? "danger" : listed ? "success" : "neutral"}>
          {hidden ? "Hidden by Tallaby" : listed ? "Eligible" : "Not eligible"}
        </Pill>
        {hidden ? (
          <p className="text-xs text-muted-foreground">
            Since {dateTime(state.hidden?.createdAt)}
            {state.hidden?.reason ? ` · ${state.hidden.reason}` : ""}
            {listed ? "" : ` · Also: ${why}`}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground first-letter:uppercase">{why}</p>
        )}
        {(state.hiddenProducts.bySeller > 0 || state.hiddenProducts.byAdmin > 0) && (
          <p className="text-xs text-muted-foreground">
            Products hidden one by one: {state.hiddenProducts.bySeller} by the seller, {state.hiddenProducts.byAdmin} by Tallaby.
          </p>
        )}
        {!state.available ? (
          <p className="text-xs text-muted-foreground">Needs migration 0195.</p>
        ) : canWrite ? (
          <SouqStoreButton storeId={storeId} hidden={hidden} reasonMax={SOUQ_STORE_REASON_MAX} />
        ) : null}
      </PanelBody>
    </Panel>
  );
}
