"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Lock, Monitor, RotateCcw, Smartphone, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Segmented, SellerButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { previewLink } from "@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor.server";
import type { WebsiteOverviewData } from "../website.types";
import { hasDraftView } from "../website-view.lib";

type View = "draft" | "live";
type Device = "desktop" | "mobile";

/**
 * The store as shoppers see it and, while there is something unpublished, as it
 * will look: Draft (shown first) and Published (owner, 2026-12-30).
 */
export function StoreFrames({ data }: { data: WebsiteOverviewData }) {
  const t = useTranslations("websiteOverview");
  const tw = useTranslations("sellerWebsite.overview");
  const [device, setDevice] = useState<Device>("desktop");
  const [chosen, setChosen] = useState<View>("draft");
  const hasDraft = hasDraftView(data);
  const view: View = hasDraft ? chosen : "live";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {hasDraft ? (
          <Segmented
            label={t("viewLabel")}
            value={view}
            onChange={setChosen}
            options={[
              { value: "draft", label: t("viewDraft") },
              { value: "live", label: t("viewLive") },
            ]}
          />
        ) : (
          <b className="text-[13px] font-bold text-(--s-text)">{t("thumbnail")}</b>
        )}
        <Segmented
          label={tw("deviceLabel")}
          value={device}
          onChange={setDevice}
          options={[
            { value: "desktop", label: <DeviceLabel icon={Monitor} text={tw("deviceDesktop")} /> },
            { value: "mobile", label: <DeviceLabel icon={Smartphone} text={tw("deviceMobile")} /> },
          ]}
        />
      </div>
      {view === "draft" ? (
        <DraftFrame storeId={data.storeId} hostname={data.hostname} device={device} title={t("viewDraft")} />
      ) : (
        // Keyed by the last publish, so a new version shows without leaving the page.
        <Frame key={data.lastPublishedAt} url={data.liveViewUrl} hostname={data.hostname} device={device} title={t("thumbnail")} />
      )}
    </>
  );
}

/** The draft through a signed "Preview on my store" link, asked for each time the frame is shown: a link stops working when the draft changes. */
function DraftFrame({ storeId, ...frame }: { storeId: string; hostname: string; device: Device; title: string }) {
  const t = useTranslations("websiteOverview");
  const [link, setLink] = useState<{ url: string } | "loading" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let shown = true;
    previewLink(storeId).then(
      (result) => shown && setLink(result.success ? { url: result.data.url } : "failed"),
      () => shown && setLink("failed"),
    );
    return () => {
      shown = false;
      setLink("loading");
    };
  }, [storeId, attempt]);

  return (
    <Frame url={typeof link === "string" ? null : link.url} {...frame}>
      {link === "loading" && <LoaderCircle className="size-5 animate-spin text-(--s-subtle) motion-reduce:animate-none" aria-label={t("draftLoading")} />}
      {link === "failed" && (
        <div role="alert" className="flex flex-col items-center gap-3 px-6 text-center text-[13px] text-(--s-muted)">
          {t("draftFailed")}
          <SellerButton variant="mini" size="xs" onClick={() => setAttempt((n) => n + 1)}>
            <RotateCcw aria-hidden />
            {t("retry")}
          </SellerButton>
        </div>
      )}
    </Frame>
  );
}

function DeviceLabel({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <span className="grid place-items-center">
      <Icon aria-hidden className="size-[15px]" />
      <span className="sr-only">{text}</span>
    </span>
  );
}

/** Width the page is drawn at, before it is scaled to fit the frame. */
const FRAME_WIDTH = { desktop: 1280, mobile: 390 } as const;

/**
 * The real storefront in a scaled, inert browser window (scripts off, not
 * clickable), so an offline store shows its real "store unavailable" page.
 * Without a `url`, its children instead.
 */
function Frame({ url, hostname, device, title, children }: { url: string | null; hostname: string; device: Device; title: string; children?: React.ReactNode }) {
  const locale = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scale = size.width ? size.width / FRAME_WIDTH[device] : 0;

  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-1 flex-col overflow-hidden rounded-t-[18px] border border-b-0 border-(--s-field) bg-(--s-surface) shadow-[0_-6px_30px_rgb(13_55_67/0.08)] transition-[max-width] duration-[450ms] ease-[cubic-bezier(.2,.7,.2,1)] motion-reduce:transition-none",
        device === "mobile" ? "max-w-[300px]" : "max-w-full",
      )}
    >
      <div aria-hidden dir="ltr" className="flex h-(--s-h-sm) shrink-0 items-center gap-2 border-b border-(--s-line-soft) bg-(--s-surface-2) px-3">
        <i className="size-[9px] shrink-0 rounded-full bg-(--s-field-strong)" />
        <i className="size-[9px] shrink-0 rounded-full bg-(--s-field-strong)" />
        <i className="size-[9px] shrink-0 rounded-full bg-(--s-field-strong)" />
        <span className="flex h-[22px] min-w-0 flex-1 items-center justify-center gap-[5px] overflow-hidden whitespace-nowrap rounded-full bg-(--s-fill) px-2 font-montserrat text-[11px] font-medium text-(--s-subtle)">
          <Lock className="size-[11px] shrink-0" />
          <span className="truncate">{hostname}</span>
        </span>
      </div>
      <div ref={ref} className="relative grid min-h-[480px] flex-1 place-items-center overflow-hidden max-[720px]:min-h-[360px]">
        {url === null
          ? children
          : scale > 0 && (
              <iframe
                aria-hidden
                src={url}
                title={title}
                tabIndex={-1}
                loading="lazy"
                sandbox=""
                className="pointer-events-none absolute start-0 top-0 border-0"
                style={{
                  width: FRAME_WIDTH[device],
                  height: size.height / scale,
                  transform: `scale(${scale})`,
                  transformOrigin: locale === "en" ? "top left" : "top right",
                }}
              />
            )}
      </div>
    </div>
  );
}
