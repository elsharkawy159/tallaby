import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";

/**
 * The live side of the admin's notifications (ROADMAP.md F-215). Postgres
 * broadcasts each new row on the private Supabase topic `admin:notifications`
 * (0098). In production the admin's session cookie is httpOnly, so a browser
 * can't join it: this process joins once, whatever the number of open tabs, and
 * app/api/notifications/stream tells each of them to look again.
 */
type Channel = ReturnType<ReturnType<typeof getServiceClient>["channel"]>;

const listeners = new Set<() => void>();
let channel: Channel | null = null;
let joined = false;

/** Whether news arrives now. While it doesn't, an open page asks by itself. */
export const isLive = () => joined;

function join() {
  if (channel) return;
  try {
    channel = getServiceClient()
      .channel("admin:notifications", { config: { private: true } })
      .on("broadcast", { event: "admin_notification" }, () => listeners.forEach((tell) => tell()))
      .subscribe((status, error) => {
        if (joined && status !== "SUBSCRIBED") logServerError("admin", "live notifications dropped", { status }, error);
        joined = status === "SUBSCRIBED";
      });
  } catch (error) {
    channel = null;
    logServerError("admin", "live notifications could not start", {}, error);
  }
}

function leave() {
  const left = channel;
  channel = null;
  joined = false;
  if (left) void getServiceClient().removeChannel(left);
}

/** Calls `tell` on every new notification, until the returned function is called. The last one out closes the connection. */
export function listenToAdminNotifications(tell: () => void): () => void {
  listeners.add(tell);
  join();
  return () => {
    listeners.delete(tell);
    if (listeners.size === 0) leave();
  };
}
