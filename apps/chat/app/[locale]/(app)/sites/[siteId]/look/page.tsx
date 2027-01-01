import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { readChatSettings } from "@workspace/chat-agent";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { resolveLocale } from "@/i18n/routing";
import { requireSite } from "@/lib/auth/session.server";
import { DEFAULT_COLOR } from "@/lib/default-look.lib";
import { LookForm } from "../../../../(setup)/start/[siteId]/look/look-form.client";
import { ImageForm } from "./image-form.client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("manage.nav"))("look") };
}

export default async function LookPage({ params }: PageProps<"/[locale]/sites/[siteId]/look">) {
  const { scope, publicKey } = await requireSite((await params).siteId);
  const locale = resolveLocale(await getLocale());
  const { name, welcome, color, icon, side, theme, shape, buttonText, image } = (await readChatSettings(scope)).settings;
  const imageUrl = (image && getPublicUrl(image, "sellers")) || null;
  return (
    <>
      <LookForm siteId={scope.siteId} publicKey={publicKey} look={{ name, welcome: welcome[locale], color: color ?? DEFAULT_COLOR, icon, side, theme: theme ?? "light", shape, buttonText: buttonText[locale] }} more={{ imageUrl }} />
      <ImageForm siteId={scope.siteId} hasImage={imageUrl !== null} />
    </>
  );
}
