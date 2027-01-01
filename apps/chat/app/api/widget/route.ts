import { after, NextResponse, type NextRequest } from "next/server";
import { checkInstall, findOutsideSite, openOutsideChat, type ChatScope } from "@workspace/chat-agent";
import { logServerError } from "@workspace/db/log";
import { createSharedRateLimiter } from "@workspace/redis";
import { BUTTON_RADIUS, CHAT_ICONS, chatColors } from "@workspace/store-chat-ui/look";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { DEFAULT_COLOR } from "@/lib/default-look.lib";
import { isFromSite } from "@/lib/frame-rules.lib";
import { messagesOf } from "@/lib/messages";
import type { WidgetLook } from "@/widget/widget.types";

/** What the button on another website looks like. Asked by the script on its pages; nothing when the chat may not show there. */


const checks = createSharedRateLimiter({ name: "chat-install-check", limit: 1, windowMs: 60_000 });

/** The script runs there, so our line of code should be on the first page: look, and the website is its owner's. */
async function confirmInstall(scope: ChatScope) {
  try {
    if ((await checks.consume(scope.siteId)).ok) await checkInstall(scope);
  } catch (error) {
    logServerError("store-chat", "install not checked", { ...scope }, error);
  }
}

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key") ?? "";
  const origin = request.headers.get("origin");
  // The browser keeps an answer for a minute, so a store's pages don't ask each time.
  const headers: Record<string, string> = { Vary: "Origin", "Cache-Control": "public, max-age=60" };
  try {
    const site = await findOutsideSite(key);
    if (!site || !origin || !isFromSite(origin, site.host)) return new NextResponse(null, { status: 204, headers });
    headers["Access-Control-Allow-Origin"] = origin;
    after(() => confirmInstall(site.scope));
    const chat = await openOutsideChat(key);
    if (!chat) return new NextResponse(null, { status: 204, headers });
    const { color, side, icon, image, buttonText, shape, theme, hiddenPaths, lift } = chat.settings;
    const look: WidgetLook = {
      ...chatColors(color || DEFAULT_COLOR),
      ...{ side, lift, hiddenPaths, radius: BUTTON_RADIUS[shape], dark: theme === "dark", icon: [...CHAT_ICONS[icon]], image: (image && getPublicUrl(image, "sellers")) || null, text: buttonText },
      labels: { ar: messagesOf("ar").button, en: messagesOf("en").button },
    };
    return NextResponse.json(look, { headers });
  } catch (error) {
    logServerError("store-chat", "button not read", {}, error);
    return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
