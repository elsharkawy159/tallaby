/**
 * True when Supabase Realtime refused a private channel: the viewer may not read
 * the topic (or the socket has no session). The client would ask again every few
 * seconds for as long as the page is open, and each try is an error in the logs,
 * so drop the channel. A lost connection is also a CHANNEL_ERROR, and keeps retrying.
 */
export function isChannelRefused(status: string, error?: Error): boolean {
  return status === "CHANNEL_ERROR" && /unauthorized|permission/i.test(error?.message ?? "");
}
