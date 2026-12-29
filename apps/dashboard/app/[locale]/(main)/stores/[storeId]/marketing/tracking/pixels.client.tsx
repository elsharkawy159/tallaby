"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Info, LoaderCircle, Plus, X } from "lucide-react";
import { MAX_PIXELS_PER_PROVIDER, MULTI_PIXEL_PROVIDERS, validateIdentifierConfig, type PixelProvider } from "@workspace/lib/integrations";
import { Link, useRouter } from "@/i18n/navigation";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { Field, IconButton, Note, SectionCard, SellerButton, Tag, TextInput } from "@/components/seller-ui";
import { AppLogo } from "../../apps/app-logo";
import { saveStorePixels } from "../../tracking/tracking.server";

export function PixelSettings({
  storeId,
  pixels,
  capiConnected,
  metaSettingsHref,
  published,
  readOnly,
}: {
  storeId: string;
  pixels: Record<PixelProvider, string[]>;
  capiConnected: boolean;
  /** The Meta Pixel app's settings: event switches and domain verification. */
  metaSettingsHref: string;
  published: boolean;
  readOnly: boolean;
}) {
  const t = useTranslations("trackingTools.pixels");

  return (
    <div data-clarity-mask="true" className="flex flex-col gap-4">
      <Note tone="info">{t("note")}</Note>
      {!published && (
        <Note tone="amber" icon={Info}>
          {t("notPublished")}
        </Note>
      )}
      {MULTI_PIXEL_PROVIDERS.map((provider) => (
        <PixelCard key={provider} storeId={storeId} provider={provider} initial={pixels[provider]} readOnly={readOnly}>
          {provider === "meta_pixel" && pixels.meta_pixel.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--s-subtle)">
              {capiConnected && pixels.meta_pixel.length > 1 && <span>{t("mainHint")}</span>}
              <Link href={metaSettingsHref} className="inline-flex items-center font-semibold text-(--s-link) hover:underline max-[600px]:min-h-10">
                {t("advanced")}
              </Link>
            </p>
          )}
        </PixelCard>
      ))}
    </div>
  );
}

/** One platform: its ids, and an input that saves each id as soon as it is added. */
function PixelCard({
  storeId,
  provider,
  initial,
  readOnly,
  children,
}: {
  storeId: string;
  provider: PixelProvider;
  initial: string[];
  readOnly: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations("trackingTools.pixels");
  const tApps = useTranslations("storeApps");
  const router = useRouter();
  const [ids, setIds] = useState(initial);
  // Fresh server data after router.refresh() wins (derived during render, no effect).
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setIds(initial);
  }
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputId = `pixel-${provider}`;
  const disabled = readOnly || isPending;

  const save = (next: string[], onSaved: () => void) => {
    startTransition(async () => {
      const result = await saveStorePixels(storeId, provider, next);
      if (!result.success) {
        const message = result.error === "invalidId" ? tApps(`providers.${provider}.invalid`) : tApps(`errors.${result.error}`);
        setError(message);
        toast.error(message);
        return;
      }
      setIds(result.data?.details.pixelIds ?? []);
      setError(null);
      onSaved();
      router.refresh();
    });
  };

  const add = () => {
    if (disabled || !value.trim()) return;
    // Same check as the server, for an immediate message.
    const checked = validateIdentifierConfig(provider, value);
    const id = checked.success ? checked.config.pixelId : undefined;
    if (!id) return setError(tApps(`providers.${provider}.invalid`));
    if (ids.includes(id)) return setError(t("duplicate"));
    if (ids.length >= MAX_PIXELS_PER_PROVIDER) return setError(t("limit", { max: MAX_PIXELS_PER_PROVIDER }));
    save([...ids, id], () => {
      setValue("");
      toast.success(t("added"));
    });
  };

  const platform = t(`platforms.${provider}`);

  return (
    <SectionCard
      title={
        <span className="flex items-center gap-3">
          <AppLogo app={provider} connected={ids.length > 0} className="size-10 rounded-xl" />
          {platform}
        </span>
      }
      action={<Tag tone={ids.length ? "success" : "muted"}>{t("count", { count: ids.length })}</Tag>}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <Field label={t("inputLabel")} htmlFor={inputId} note={t("inputHint")} error={error}>
          <div className="flex gap-2">
            <TextInput
              id={inputId}
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              className="min-w-0 flex-1 text-start font-montserrat"
              placeholder={tApps(`providers.${provider}.placeholder`)}
              value={value}
              disabled={readOnly}
              aria-invalid={error ? true : undefined}
              onChange={(event) => {
                setValue(event.target.value);
                setError(null);
              }}
            />
            <SellerButton type="submit" variant="solid" className="h-(--s-h-field)" disabled={disabled || !value.trim()}>
              {isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
              {t("add")}
            </SellerButton>
          </div>
        </Field>
      </form>

      {ids.length > 0 && (
        <ul aria-label={t("listLabel", { platform })} className="flex flex-wrap gap-2">
          {ids.map((id, index) => (
            <li key={id} className="flex min-w-0 max-w-full items-center gap-2 rounded-xl border border-(--s-line) bg-(--s-surface) ps-3">
              <bdi dir="ltr" className="min-w-0 break-all font-montserrat text-[13px] font-semibold text-(--s-text)">
                {id}
              </bdi>
              {provider === "meta_pixel" && index === 0 && ids.length > 1 && <Tag>{t("main")}</Tag>}
              <IconButton aria-label={t("remove", { id })} disabled={disabled} onClick={() => setRemoving(id)}>
                <X aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      {children}

      <ConfirmActionDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("removeConfirm.title")}
        description={t("removeConfirm.description", { id: removing ?? "" })}
        confirmLabel={t("removeConfirm.confirm")}
        destructive
        pending={isPending}
        onConfirm={() =>
          save(
            ids.filter((id) => id !== removing),
            () => {
              setRemoving(null);
              toast.success(t("removed"));
            },
          )
        }
      />
    </SectionCard>
  );
}
