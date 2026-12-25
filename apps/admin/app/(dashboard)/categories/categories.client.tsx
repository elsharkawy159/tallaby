"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { revalidateCategoriesCache, type CategorySearchResult } from "@/actions/categories";
import { EmptyState, FilterBar, Panel, PanelBody, PanelHeader, number, type DataTableFilter } from "@/components/admin-ui";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { CategoryTree } from "./_components/categories.chunks";
import { CategoryAddDialog } from "./_components/category-add-dialog";
import { CategorySearchBar } from "./_components/category-search-bar";
import { CATEGORY_CHILDREN_KEY } from "./_components/use-category-children";
import type { Category, Locale } from "./categories.types";

const LOCALE_FILTER: DataTableFilter[] = [
  {
    id: "locale",
    title: "Names in",
    type: "select",
    defaultValue: "en",
    options: [
      { value: "en", label: "English" },
      { value: "ar", label: "Arabic" },
    ],
  },
];

/** Reads the tree again: the main categories from the server page, open branches from their own queries. */
function useRefreshTree() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [CATEGORY_CHILDREN_KEY] });
    void queryClient.invalidateQueries({ queryKey: ["category-search"] });
    router.refresh();
  }, [queryClient, router]);
}

/** Clears the category cache of the stores, the dashboard and the admin. */
export function RefreshCategoriesButton() {
  const refreshTree = useRefreshTree();
  const [pending, startTransition] = useTransition();

  const refresh = () =>
    startTransition(async () => {
      const result = await revalidateCategoriesCache().catch(() => ({ success: false as const }));
      if (!result.success) {
        toast.error("The category cache could not be cleared.");
        return;
      }
      refreshTree();
      toast.success("Categories refreshed on the stores and the dashboard");
    });

  return (
    <Button variant="outline" size="sm" onClick={refresh} disabled={pending} title="Clears the category cache of the stores and the dashboard">
      <RefreshCw className={cn(pending && "animate-spin")} aria-hidden />
      Refresh
    </Button>
  );
}

export function AddCategoryButton() {
  const refreshTree = useRefreshTree();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Add category
      </Button>
      <CategoryAddDialog parentId={null} locale="en" open={open} onOpenChange={setOpen} onSuccess={refreshTree} />
    </>
  );
}

const SCROLL_POLL_INTERVAL_MS = 100;
const SCROLL_POLL_MAX_ATTEMPTS = 50; // ~5 seconds max wait
const SCROLL_AFTER_FOUND_MS = 150; // Brief delay after element found for layout/accordion

export function CategoriesContent({
  rootCategories,
  locale,
  search,
}: {
  rootCategories: Category[];
  locale: Locale;
  /** `?search=` narrows the main categories by name. */
  search?: string;
}) {
  const refreshTree = useRefreshTree();
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [scrollToCategoryId, setScrollToCategoryId] = useState<string | null>(null);
  const treeRef = useRef<HTMLDivElement>(null);

  const handleSearchSelect = (result: CategorySearchResult) => {
    setExpandedIds(result.ancestryIds);
    setScrollToCategoryId(result.id);
  };

  // Wait for the target category to be fetched and rendered, then scroll to it
  useEffect(() => {
    if (!scrollToCategoryId || !treeRef.current) return;

    let attempts = 0;
    const tree = treeRef.current;

    const scrollToElement = () => {
      const el = tree.querySelector(`[data-category-id="${scrollToCategoryId}"]`);
      if (!el) return false;
      setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), SCROLL_AFTER_FOUND_MS);
      // Clear highlight after scroll completes
      setTimeout(() => setScrollToCategoryId(null), 2500);
      return true;
    };

    const interval = setInterval(() => {
      attempts++;
      if (scrollToElement() || attempts >= SCROLL_POLL_MAX_ATTEMPTS) clearInterval(interval);
    }, SCROLL_POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [scrollToCategoryId]);

  const mainCount = `${number(rootCategories.length)} main ${rootCategories.length === 1 ? "category" : "categories"}`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <CategorySearchBar locale={locale} onSelect={handleSearchSelect} className="w-full sm:w-96" />
        <FilterBar filters={LOCALE_FILTER} alsoClear={["search"]} />
      </div>
      <Panel>
        <PanelHeader
          title="Category tree"
          description={search ? `${mainCount} with "${search}" in the name` : `${mainCount}. Open one to see what is under it.`}
        />
        <PanelBody className="px-2 sm:px-3">
          <div ref={treeRef}>
            {rootCategories.length === 0 ? (
              <EmptyState
                title={search ? "No main category matches." : "No categories yet."}
                hint={search ? "Clear the search to see them all." : "Add the first one with the button at the top."}
              />
            ) : (
              <CategoryTree
                rootCategories={rootCategories}
                locale={locale}
                onRefresh={refreshTree}
                expandedIds={expandedIds}
                onExpandedIdsChange={setExpandedIds}
                scrollToCategoryId={scrollToCategoryId}
              />
            )}
          </div>
        </PanelBody>
      </Panel>
    </>
  );
}
