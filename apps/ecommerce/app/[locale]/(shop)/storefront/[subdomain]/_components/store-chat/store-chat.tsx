import { getLocale, getTranslations } from "next-intl/server";
import type { StoreWhatsAppButtonSettings } from "@workspace/lib/stores/whatsapp-button";
import { ButtonFace, chatColors } from "@workspace/store-chat-ui/look";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import type { LauncherSettings } from "@/lib/store-chat/launcher.server";
import { launcherCss, launcherPlace } from "@/lib/store-chat/launcher-place.lib";
import { StoreChatLauncher } from "./launcher.client";

/** Tallaby Chat's button with its place and colours worked out on the server. `whatsapp`: the WhatsApp button's settings while it shows. */
export async function StoreChat({ launcher, whatsapp }: { launcher: LauncherSettings; whatsapp: StoreWhatsAppButtonSettings | null }) {
  const [t, locale] = await Promise.all([getTranslations("storeChat"), getLocale()]);
  const { color, side, pages, icon, image, buttonText, shape, theme } = launcher;
  const text = buttonText[locale === "ar" ? "ar" : "en"];
  const colors = color ? chatColors(color) : { background: "var(--sf-brand)", ink: "var(--sf-brand-ink)" };
  const place = launcherPlace(side, whatsapp);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: launcherCss(place, { shape, text: text !== "" }) }} />
      <StoreChatLauncher pages={pages} side={side} theme={theme} colors={colors} labels={{ open: text || t("open"), close: t("close"), failed: t("loadFailed") }}>
        <ButtonFace icon={icon} imageUrl={image && getPublicUrl(image, "sellers")} text={text} />
      </StoreChatLauncher>
    </>
  );
}
