import { getTranslations } from "next-intl/server";
import type { StoreWhatsAppButtonSettings } from "@workspace/lib/stores/whatsapp-button";
import { inkOnColor } from "@workspace/store-sections/palette";
import type { LauncherSettings } from "@/lib/store-chat/launcher.server";
import { launcherCss, launcherPlace } from "@/lib/store-chat/launcher-place.lib";
import { StoreChatLauncher } from "./launcher.client";

/** Tallaby Chat's button with its place and colours worked out on the server. `whatsapp`: the WhatsApp button's settings while it shows. */
export async function StoreChat({ launcher, whatsapp }: { launcher: LauncherSettings; whatsapp: StoreWhatsAppButtonSettings | null }) {
  const t = await getTranslations("storeChat");
  const { color, side, pages } = launcher;
  const colors = color ? { background: color, ink: inkOnColor(color) } : { background: "var(--sf-brand)", ink: "var(--sf-brand-ink)" };
  const place = launcherPlace(side, whatsapp);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: launcherCss(place) }} />
      <StoreChatLauncher pages={pages} side={side} colors={colors} labels={{ open: t("open"), close: t("close"), failed: t("loadFailed") }} />
    </>
  );
}
