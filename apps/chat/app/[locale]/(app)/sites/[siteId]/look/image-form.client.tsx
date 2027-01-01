"use client";

import { ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { saveButtonImage } from "@/actions/site";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, SectionCard } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function ImageForm({ siteId, hasImage }: { siteId: string; hasImage: boolean }) {
  const t = useTranslations("manage.look");
  const router = useRouter();
  const { pending, result, run } = useServerAction(saveButtonImage, { ok: false, error: "generic" }, ({ ok }) => ok && router.refresh());
  return (
    <SectionCard icon={ImageIcon} title={t("image")} description={t("imageBody")}>
      <form onSubmit={onSubmitFields((_field, form) => run(siteId, new FormData(form)))} className="flex flex-col gap-3">
        <input type="file" name="image" aria-label={t("image")} accept="image/png,image/jpeg,image/webp" required className="min-h-11 w-full text-[13px] file:me-3 file:h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-(--s-fill) file:px-4 file:font-bold file:text-(--s-ink)" />
        {result && !result.ok && <SetupErrorNote error={result.error} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="solid" disabled={pending} aria-busy={pending}>
            {t("upload")}
          </Button>
          {hasImage && (
            <Button variant="outline" disabled={pending} onClick={() => run(siteId, null)}>
              {t("remove")}
            </Button>
          )}
        </div>
      </form>
    </SectionCard>
  );
}
