"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { LoaderCircle, Palette, Search, Share2, Store, type LucideIcon } from "lucide-react";
import { normalizeSocialLink } from "@workspace/store-sections/social";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { Panel, PanelHeader } from "@/components/admin-ui";
import { BrandForm, DetailsForm, SeoForm, SocialForm } from "./site-settings-forms.client";
import { SeoPreview, StorePreview } from "./site-settings-preview.client";
import type { SiteSettingsInitial } from "./site-settings.dto";
import { siteSettingsSection, type SiteSettingsSection } from "./site-settings.lib";
import { saveStoreDesignAction, saveStoreDetailsAction, saveStoreSeoAction, saveStoreSocialAction } from "./site-settings.server";

/**
 * Which section, and how its changes reach visitors. Saying it next to the Save
 * button is what keeps admins from assuming a draft change is already live.
 */
const SECTIONS: readonly { id: SiteSettingsSection; label: string; icon: LucideIcon; live: boolean }[] = [
  { id: "details", label: "Store details", icon: Store, live: true },
  { id: "brand", label: "Brand & design", icon: Palette, live: false },
  { id: "social", label: "Social media", icon: Share2, live: true },
  { id: "seo", label: "Search & sharing", icon: Search, live: true },
];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function SiteSettingsEditor({
  storeId,
  storeName,
  storeHost,
  siteLive,
  readOnly,
  fontClassName,
  initial,
}: {
  storeId: string;
  storeName: string;
  /** The storefront's host as visitors see it (custom domain or subdomain). */
  storeHost: string;
  siteLive: boolean;
  /** Archived or suspended store, or a moderator: nothing can be saved. */
  readOnly: boolean;
  fontClassName: string;
  initial: SiteSettingsInitial;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const section = siteSettingsSection(params.get("section"));
  const [saved, setSaved] = useState(initial);
  const [details, setDetails] = useState(initial.details);
  const [social, setSocial] = useState(initial.social);
  const [seo, setSeo] = useState(initial.seo);
  const [design, setDesign] = useState(initial.design.value);
  const [pending, startTransition] = useTransition();

  const dirty: Record<SiteSettingsSection, boolean> = {
    details: !same(details, saved.details),
    brand: !same(design, saved.design.value),
    social: !same(social, saved.social),
    seo: !same(seo, saved.seo),
  };
  const current = SECTIONS.find((item) => item.id === section)!;

  /** Only the address changes: no server round trip, and unsaved edits in the other sections stay. */
  const open = (next: SiteSettingsSection) => {
    const query = new URLSearchParams(params.toString());
    query.set("section", next);
    window.history.replaceState(null, "", `${pathname}?${query.toString()}`);
  };

  const socialErrors = useMemo(
    () =>
      Object.fromEntries(
        social.filter((row) => row.value.trim() && !normalizeSocialLink(row.platform, row.value)).map((row) => [row.platform, true]),
      ) as Record<string, boolean>,
    [social],
  );
  const blocked =
    (section === "details" && (!details.name.trim() || !details.supportedLocales.includes(details.defaultLocale))) ||
    (section === "social" && Object.keys(socialErrors).length > 0) ||
    (section === "seo" && seo.titleTemplate.trim() !== "" && seo.titleTemplate.split("%s").length !== 2);

  const reset = () => {
    if (section === "details") setDetails(saved.details);
    if (section === "brand") setDesign(saved.design.value);
    if (section === "social") setSocial(saved.social);
    if (section === "seo") setSeo(saved.seo);
  };

  const save = (publishNow = false) =>
    startTransition(async () => {
      if (section === "details") {
        const result = await saveStoreDetailsAction(storeId, details);
        if (!result.success) return void toast.error(result.error);
        setSaved((s) => ({ ...s, details }));
        toast.success(result.message);
      } else if (section === "social") {
        const result = await saveStoreSocialAction(storeId, social);
        if (!result.success) return void toast.error(result.error);
        setSaved((s) => ({ ...s, social }));
        toast.success(result.message);
      } else if (section === "seo") {
        const result = await saveStoreSeoAction(storeId, seo);
        if (!result.success) return void toast.error(result.error);
        setSaved((s) => ({ ...s, seo }));
        toast.success(result.message);
      } else {
        const result = await saveStoreDesignAction(storeId, design, saved.design.version, publishNow);
        if (!result.success) return void toast.error(result.error);
        setSaved((s) => ({ ...s, design: { value: design, version: result.data.version } }));
        toast.success(result.message);
      }
      router.refresh();
    });

  return (
    <Panel className="overflow-hidden">
      <PanelHeader title="Website settings" description="Every save is recorded in the store's activity log." />
      <div role="tablist" aria-label="Website settings" className="mt-3 flex gap-1 overflow-x-auto border-b px-3 [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden">
        {SECTIONS.map((item) => {
          const Icon = item.icon;
          const active = item.id === section;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`site-tab-${item.id}`}
              aria-selected={active}
              aria-controls="site-settings-panel"
              onClick={() => open(item.id)}
              className={cn(
                "-mb-px inline-flex shrink-0 items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                active ? "border-primary bg-primary-soft font-semibold text-primary-ink" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {item.label}
              {dirty[item.id] && <span role="img" className="size-1.5 rounded-full bg-accent" aria-label="Unsaved changes" />}
            </button>
          );
        })}
      </div>

      <div
        id="site-settings-panel"
        role="tabpanel"
        aria-labelledby={`site-tab-${section}`}
        className="grid gap-6 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_22rem]"
      >
        <fieldset disabled={readOnly || pending} className="min-w-0 space-y-6">
          {section === "details" && <DetailsForm storeId={storeId} value={details} onChange={setDetails} />}
          {section === "brand" && <BrandForm value={design} onChange={setDesign} />}
          {section === "social" && <SocialForm rows={social} errors={socialErrors} onChange={setSocial} />}
          {section === "seo" && <SeoForm storeId={storeId} storeName={details.name || storeName} value={seo} onChange={setSeo} />}
        </fieldset>

        <aside className="min-w-0 xl:sticky xl:top-4 xl:self-start" aria-label="Preview">
          <p className="mb-2 text-xs text-muted-foreground">How visitors see it</p>
          {section === "seo" ? (
            <SeoPreview seo={seo} storeName={details.name || storeName} host={storeHost} description={details.description} />
          ) : (
            <StorePreview className={fontClassName} details={details} design={design} social={social} host={storeHost} focus={section} />
          )}
        </aside>
      </div>

      <div className="flex flex-col gap-3 border-t bg-muted/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className={cn("size-2 shrink-0 rounded-full", current.live ? "bg-success" : "bg-accent")} aria-hidden />
          {readOnly
            ? "Read only. Archived and suspended stores can't be changed, and moderators can only view."
            : current.live
              ? "Changes here are live as soon as you save."
              : siteLive
                ? "Saved to the drafts. Visitors see it after you publish."
                : "Saved to the drafts. The website is offline, so nothing changes for visitors yet."}
        </p>
        {!readOnly && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="soft" size="sm" onClick={reset} disabled={!dirty[section] || pending}>
              Undo changes
            </Button>
            {section === "brand" ? (
              <>
                <Button variant={siteLive ? "outline" : "secondary"} size="sm" onClick={() => save(false)} disabled={!dirty.brand || pending}>
                  {pending && <LoaderCircle className="animate-spin" aria-hidden />}
                  Save to drafts
                </Button>
                {siteLive && (
                  <Button variant="secondary" size="sm" onClick={() => save(true)} disabled={!dirty.brand || pending}>
                    Save and publish
                  </Button>
                )}
              </>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => save()} disabled={!dirty[section] || blocked || pending}>
                {pending && <LoaderCircle className="animate-spin" aria-hidden />}
                Save changes
              </Button>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
