import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";

/** A settings tab's content while it streams; the layout's header and menu stay in the static shell. */
export function SettingsTabSkeleton() {
  return (
    <>
      <FormCardSkeleton rows={3} />
      <FormCardSkeleton rows={2} />
    </>
  );
}
