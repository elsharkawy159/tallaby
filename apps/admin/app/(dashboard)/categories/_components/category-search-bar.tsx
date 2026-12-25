"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FolderTree, LoaderCircle, Search } from "lucide-react";
import { searchCategories, type CategorySearchResult } from "@/actions/categories";
import { number } from "@/components/admin-ui";
import { Input } from "@workspace/ui/components/input";
import { useDebounce } from "@workspace/ui/hooks/use-debounce";
import { cn } from "@workspace/ui/lib/utils";
import type { Locale } from "../categories.types";

const DEBOUNCE_MS = 200;

/** Finds a category at any depth; picking one opens the tree at it. */
export function CategorySearchBar({
  locale,
  onSelect,
  className,
}: {
  locale: Locale;
  onSelect: (result: CategorySearchResult) => void;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const debouncedQuery = useDebounce(query.trim(), DEBOUNCE_MS);
  const { data, isFetching, isError } = useQuery({
    queryKey: ["category-search", debouncedQuery, locale],
    queryFn: () => searchCategories({ locale, search: debouncedQuery, limit: 50 }),
    enabled: debouncedQuery.length > 0,
    staleTime: 60 * 1000,
  });
  const results = data?.success ? data.data : [];
  const failed = isError || data?.success === false;

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    return () => document.removeEventListener("mousedown", closeOutside);
  }, []);

  const select = (result: CategorySearchResult) => {
    onSelect(result);
    setQuery("");
    setIsOpen(false);
  };

  const showResults = isOpen && query.trim() !== "" && debouncedQuery !== "";

  return (
    <div
      ref={containerRef}
      className={cn("relative", className)}
      onKeyDown={(event) => event.key === "Escape" && setIsOpen(false)}
    >
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        placeholder="Find a category by name or slug"
        aria-label="Find a category by name or slug"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        className="h-8 w-full bg-card pl-8"
        autoComplete="off"
        role="combobox"
        aria-expanded={showResults}
        aria-controls="category-search-results"
        aria-autocomplete="list"
      />

      {showResults && (
        <div
          id="category-search-results"
          role="listbox"
          aria-label="Categories found"
          className="absolute top-full right-0 left-0 z-50 mt-1 max-h-96 overflow-auto rounded-lg border bg-popover py-1 shadow-lg"
        >
          {isFetching && results.length === 0 ? (
            <p className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              Searching…
            </p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              {failed ? "The search failed. Try again." : "No categories found."}
            </p>
          ) : (
            results.map((result) => (
              <button
                key={result.id}
                type="button"
                role="option"
                aria-selected="false"
                onClick={() => select(result)}
                className="flex w-full items-start gap-3 px-4 py-2.5 text-left text-sm transition-colors outline-none hover:bg-muted focus-visible:bg-muted"
              >
                <FolderTree className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span dir="auto" className="block truncate text-left font-medium" title={result.name ?? undefined}>
                    {result.name || "Unnamed"}
                  </span>
                  <span dir="auto" className="block truncate text-left text-xs text-muted-foreground" title={result.breadcrumbPath}>
                    {result.breadcrumbPath}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                    {number(result.productCount)} {result.productCount === 1 ? "product" : "products"}
                    {result.childrenCount > 0 &&
                      `, ${number(result.childrenCount)} ${result.childrenCount === 1 ? "sub-category" : "sub-categories"}`}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
