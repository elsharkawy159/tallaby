import { Suspense } from "react";
import { logServerError } from "@workspace/db/log";
import { listStoreIntegrationsForAdmin } from "@workspace/lib/admin/server";
import { LoadError, Panel, PanelBody, PanelHeader, number } from "@/components/admin-ui";
import { IntegrationsTable } from "../../integrations/integrations-table";
import { StoreChatPilotPanel } from "./store-chat-pilot.data";
import type { StoreTabProps } from "./store-overview";

export function StoreIntegrationsTab({ store }: StoreTabProps) {
  return (
    <div className="space-y-4">
      <Suspense>
        <StoreChatPilotPanel sellerId={store.sellerId} storeId={store.id} />
      </Suspense>
      <ConnectedServices store={store} />
    </div>
  );
}

async function ConnectedServices({ store }: Pick<StoreTabProps, "store">) {
  const rows = await listStoreIntegrationsForAdmin(store.id).catch((error) => {
    logServerError("admin", "store integrations load failed", { storeId: store.id }, error);
    return null;
  });
  if (!rows) return <LoadError message="The integrations could not be loaded." />;
  return (
    <Panel>
      <PanelHeader
        title={`${number(rows.length)} ${rows.length === 1 ? "integration" : "integrations"}`}
        description="Pixels, analytics and other connected services. Keys are never shown."
      />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <IntegrationsTable rows={rows} />
      </PanelBody>
    </Panel>
  );
}
