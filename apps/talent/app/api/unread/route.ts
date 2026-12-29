import { countTalentNotifications, countUnreadChats } from "@workspace/lib/freelancers/server";
import { privateJson } from "@/lib/private-json.server";

/** The numbers beside Messages and Notifications. */
export const GET = () =>
  privateJson("unread", async (userId) => {
    const [messages, notifications] = await Promise.all([countUnreadChats(userId), countTalentNotifications(userId)]);
    return { messages, notifications };
  });
