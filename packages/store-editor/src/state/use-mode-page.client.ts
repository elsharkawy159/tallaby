"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { EditorAdapter } from "../adapter.types";
import { useStorePreview } from "./use-store-preview.client";

/**
 * The top bar's three actions for the editors that aren't Drag & Drop (the
 * Code Editor, UI Blocks): publish, preview on the store and go to another
 * mode. Each saves first, and none goes on when that fails: `flush` shows its
 * own error then. Publishing goes through the host's `publish`, so its checks,
 * messages and redirects are Drag & Drop's.
 */
export function useModePage({
  publish: publishSite,
  previewLink,
  flush,
  isLive: initiallyLive,
  onPublishStart,
}: {
  publish: EditorAdapter["publish"];
  previewLink: NonNullable<EditorAdapter["previewLink"]>;
  flush: () => Promise<boolean>;
  isLive: boolean;
  /** Right before the host publishes; what it returns is called when that worked. */
  onPublishStart: () => () => void;
}) {
  const t = useTranslations("storeEditor");
  const [isLive, setIsLive] = useState(initiallyLive);
  const [publishing, setPublishing] = useState(false);
  const [switching, setSwitching] = useState(false);
  const preview = useStorePreview(previewLink, flush, { saveErrors: false });

  const publish = async () => {
    if (publishing) return;
    setPublishing(true);
    try {
      if (!(await flush())) return;
      const onPublished = onPublishStart();
      const result = await publishSite();
      if (result.success) {
        setIsLive(true);
        onPublished();
        toast.success(t("published", { number: result.data.revisionNumber }));
      } else if (result.error !== "cancelled") toast.error(t(`errors.${result.error}`));
    } catch {
      toast.error(t("errors.generic"));
    } finally {
      setPublishing(false);
    }
  };

  /** A full load: the router would keep the other editor as it was left, with the draft from before. */
  const switchMode = async (href: string) => {
    if (switching) return;
    setSwitching(true);
    if (await flush().catch(() => false)) window.location.assign(href);
    else setSwitching(false);
  };

  return { publish, publishing, isLive, preview, switchMode, switching };
}

export type ModePage = ReturnType<typeof useModePage>;
