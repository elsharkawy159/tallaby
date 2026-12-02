import { Badge } from "@workspace/ui/components/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card";
import {
  getSouqAdminProductState,
  getSouqAdminStoreState,
  SOUQ_STORE_REASON_MAX,
} from "@workspace/lib/souq/admin/server";
import { isAdminWriteRole } from "@workspace/lib/admin";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { formatAdminDate } from "../../stores/stores.lib";
import { SOUQ_STORE_LABELS, souqProductStateLabel, type SouqStateTone } from "./souq-admin.lib";
import { SouqProductButton, SouqStoreButton } from "./souq-admin.client";

const TONE: Record<SouqStateTone, string> = {
  listed: "border-emerald-200 bg-emerald-50 text-emerald-700",
  hidden: "border-red-200 bg-red-50 text-red-700",
  muted: "",
};

/** Admin's product page: the product's state on Tallaby Souq and the hide / show button (F-118h). */
export async function SouqProductControl({ productId }: { productId: string }) {
  const [state, admin] = await Promise.all([getSouqAdminProductState(productId).catch(() => null), getCurrentAdminUser()]);
  if (!state) return null;
  const { label, tone } = souqProductStateLabel(state);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-1.5">
      <span className="text-sm font-medium">Tallaby Souq</span>
      <Badge variant="outline" className={TONE[tone]}>
        {label}
      </Badge>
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
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tallaby Souq</CardTitle>
        <CardDescription>Whether this store&apos;s products show on souq.tallaby.com.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-3 text-sm">
        {hidden ? (
          <Badge variant="outline" className={TONE.hidden}>
            Hidden by Tallaby
          </Badge>
        ) : (
          <Badge variant="outline" className={state.eligibility === "listed" ? TONE.listed : undefined}>
            {SOUQ_STORE_LABELS[state.eligibility]}
          </Badge>
        )}
        {hidden && (
          <p className="text-xs text-muted-foreground">
            Since {formatAdminDate(state.hidden?.createdAt ?? null)}
            {state.hidden?.reason ? ` · ${state.hidden.reason}` : ""}
            {state.eligibility !== "listed" ? ` · Also: ${SOUQ_STORE_LABELS[state.eligibility].replace(/^Not eligible: /, "")}` : ""}
          </p>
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
      </CardContent>
    </Card>
  );
}
