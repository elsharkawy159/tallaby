import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/seller-ui";
import type { TutorialVideoId } from "@/lib/tutorials/tutorial-videos";
import { AllSettingsButton } from "./all-settings-button.client";
import type { StoreSettingsMenuKey } from "./store-settings-menu.lib";

/** The settings pages with a header here; the other menu items open a section or a page of their own. */
type SettingsPage = Exclude<StoreSettingsMenuKey, "languages" | "deleteAccount" | "plan">;

/**
 * The header of a store settings page: its name in the settings menu, so the two never differ, and a
 * line about it (F-191). Put it outside the page's <Suspense>, so it is in the static shell. Server-safe.
 */
export function SettingsHeader({ page, video }: { page: SettingsPage; video?: TutorialVideoId }) {
  const t = useTranslations("storeSettingsMenu");
  return <PageHeader title={t(page)} description={t(`descriptions.${page}`)} video={video} actions={<AllSettingsButton />} />;
}
