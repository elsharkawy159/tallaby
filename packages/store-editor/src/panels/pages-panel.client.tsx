"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle, Package, Plus, Trash2 } from "lucide-react";
import { isProductPage } from "@workspace/store-sections";
import { useStore } from "zustand";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { cn } from "@workspace/ui/lib/utils";
import { useEditorAdapter } from "../adapter.client";
import { PasteNewPage } from "../blocks/code-blocks-entries.client";
import { BUILT_IN_PAGE_NAMES, missingBuiltInPages, pagesPanelOrder } from "../lib/editor-pages.lib";
import type { EditorPage, EditorStore } from "../state/editor.store";

export const nameOf = (value: { ar?: string; en?: string }, locale: string) => (locale === "en" ? value.en || value.ar : value.ar || value.en) || "";

export function PagesPanel({ store, uiLocale }: { store: EditorStore; uiLocale: string }) {
  // Only rendered when the host has pages (capabilities.pages).
  const { pages: pagesApi, capabilities } = useEditorAdapter();
  const t = useTranslations("storeEditor.pages");
  const tErrors = useTranslations("storeEditor.errors");
  const state = useStore(store);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  // What is being created: "new" (the form) or a built-in page's slug; null when idle.
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<EditorPage | null>(null);

  const createPage = async (pageName: { ar?: string; en?: string }, pageSlug: string, busyKey: string): Promise<boolean> => {
    if (!pagesApi || busy) return false;
    setBusy(busyKey);
    const result = await pagesApi.create({ name: pageName, slug: pageSlug });
    setBusy(null);
    if (!result.success) {
      toast.error(tErrors(result.error));
      return false;
    }
    // The list as it is now: pages edited or saved during the request keep their text and version.
    state.setPages([...store.getState().pages, { id: result.data.id, slug: result.data.slug, isHome: false, name: pageName, seo: {}, showInNav: true, content: { sections: [] }, version: 1 }]);
    state.setActivePage(result.data.id);
    // A new page starts by choosing a design: Add › Templates, filtered to this page.
    if (capabilities.templates) {
      state.setAddTab("templates");
      state.setRail("add");
    }
    return true;
  };

  const add = async () => {
    if (await createPage({ [state.defaultLocale]: name }, slug, "new")) {
      setName("");
      setSlug("");
    }
  };

  const builtIn = missingBuiltInPages(state.pages);

  const toggleNav = async (page: EditorPage) => {
    if (!pagesApi) return;
    const result = await pagesApi.update(page.id, { showInNav: !page.showInNav });
    if (!result.success) return toast.error(tErrors(result.error));
    state.setPages(store.getState().pages.map((p) => (p.id === page.id ? { ...p, showInNav: !p.showInNav } : p)));
  };

  const remove = async (page: EditorPage) => {
    if (store.getState().dirtyPages[page.id]) return toast.error(tErrors("saveFirst"));
    if (!pagesApi) return;
    const result = await pagesApi.remove(page.id);
    if (!result.success) return toast.error(tErrors(result.error));
    state.setPages(store.getState().pages.filter((p) => p.id !== page.id));
  };

  return (
    <div className="space-y-4">
      <ul className="space-y-1">
        {pagesPanelOrder(state.pages).map((page) => (
          <li key={page.id} className={cn("flex min-h-11 items-center gap-2 rounded-[14px] border border-(--s-line) px-3 py-2 text-[13px] transition-colors hover:border-(--tallaby-teal-100)", page.id === state.activePageId && "border-(--s-primary) bg-(--s-tint) hover:border-(--s-primary)")}>
            <button type="button" className="flex min-w-0 flex-1 flex-col items-start text-start font-semibold text-(--s-text)" onClick={() => state.setActivePage(page.id)}>
              <span className="max-w-full truncate">{nameOf(page.name, uiLocale) || page.slug}</span>
              <span dir="ltr" className="max-w-full truncate font-montserrat text-[11px] font-medium text-(--s-subtle)">
                {/* The product page draws every product, at /products/<slug>. */}
                /{page.isHome ? "" : isProductPage(page) ? "products/…" : page.slug}
              </span>
            </button>
            {isProductPage(page) ? (
              // Fixed page: no menu toggle, no delete (the server refuses both too).
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                <Package className="size-3" aria-hidden />
                {t("productBadge")}
              </span>
            ) : !page.isHome && (
              <>
                <button type="button" className="text-xs text-muted-foreground underline-offset-2 hover:underline" onClick={() => void toggleNav(page)}>
                  {page.showInNav ? t("inMenu") : t("hidden")}
                </button>
                <button type="button" aria-label={t("delete")} onClick={() => setDeleting(page)} className="text-muted-foreground">
                  <Trash2 className="size-3.5" />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {builtIn.length > 0 && (
        <div className="space-y-1.5">
          <div>
            <p className="text-[12.5px] font-bold text-(--s-body)">{t("builtInTitle")}</p>
            <p className="text-xs text-muted-foreground">{t("builtInHint")}</p>
          </div>
          <ul className="space-y-1">
            {builtIn.map((builtInSlug) => (
              <li key={builtInSlug} className="flex min-h-11 items-center gap-2 rounded-[14px] border border-(--s-line) px-3 py-2 text-[13px]">
                <div className="flex min-w-0 flex-1 flex-col items-start text-start font-semibold text-(--s-text)">
                  <span className="max-w-full truncate">{nameOf(BUILT_IN_PAGE_NAMES[builtInSlug], uiLocale)}</span>
                  <span dir="ltr" className="max-w-full truncate font-montserrat text-[11px] font-medium text-(--s-subtle)">
                    /{builtInSlug}
                  </span>
                </div>
                <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={() => void createPage({ ...BUILT_IN_PAGE_NAMES[builtInSlug] }, builtInSlug, builtInSlug)}>
                  {busy === builtInSlug && <LoaderCircle className="animate-spin" aria-hidden />}
                  {t("customize")}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <form
        className="space-y-2.5 rounded-[14px] border border-(--s-line) p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <p className="text-[12.5px] font-bold text-(--s-body)">{t("new")}</p>
        <div className="space-y-1">
          <Label htmlFor="new-page-name">{t("name")}</Label>
          <Input id="new-page-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="new-page-slug">{t("slug")}</Label>
          <Input id="new-page-slug" dir="ltr" value={slug} placeholder="about" onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} />
          <p className="text-xs text-muted-foreground">{t("slugHint")}</p>
        </div>
        <Button type="submit" size="sm" className="w-full" disabled={busy !== null || !name.trim() || !slug}>
          {busy === "new" ? <LoaderCircle className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
          {t("create")}
        </Button>
        <PasteNewPage disabled={busy !== null} />
      </form>
      {/* A deleted page doesn't come back with Undo. */}
      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle", { name: deleting ? nameOf(deleting.name, uiLocale) || deleting.slug : "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={() => deleting && void remove(deleting)}>
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
