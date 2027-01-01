import { readChatSettings, tallabyScope } from "@workspace/chat-agent";
import { logServerError } from "@workspace/db/log";
import { Panel, PanelBody, PanelHeader } from "@/components/admin-ui";
import { StoreChatPilotButton } from "./store-chat-pilot.client";

/** Whether this store is on Tallaby Chat's pilot list (ROADMAP.md F-206b). Not there when the read fails, for example before migration 0256. */
export async function StoreChatPilotPanel({ sellerId, storeId }: { sellerId: string; storeId: string }) {
  const chat = await readChatSettings(tallabyScope(sellerId, storeId)).catch((error) => {
    logServerError("admin", "store chat settings load failed", { storeId }, error);
    return null;
  });
  if (!chat) return null;
  return (
    <Panel>
      <PanelHeader
        title="Tallaby Chat pilot"
        description={
          chat.pilot
            ? `On the pilot list. The seller sees the app while the tallaby_chat switch is on.${chat.paused ? " They have paused it." : ""}`
            : "Not on the pilot list, so the seller can't see the app."
        }
      />
      <PanelBody>
        <StoreChatPilotButton storeId={storeId} pilot={chat.pilot} />
      </PanelBody>
    </Panel>
  );
}
