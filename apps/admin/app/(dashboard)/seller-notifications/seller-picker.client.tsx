"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { LoaderCircle, Search, X } from "lucide-react";

import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { SELLER_SEARCH_MAX, SELLER_SEARCH_MIN, type SellerSearchResult } from "@workspace/lib/admin";
import { storeHostname } from "@workspace/lib/storefront";
import { StatusBadge } from "@/components/admin-ui";
import { searchSellersAction } from "./seller-notifications.server";

const DEBOUNCE_MS = 300;

/** "Nour · nour.mytallaby.com · nour-shop.com" for one result. */
function SellerLines({ seller }: { seller: SellerSearchResult }) {
  const places = [
    ...seller.stores.map((store) => (store.subdomain ? storeHostname(store.subdomain) : store.name)),
    ...seller.domains,
  ];
  return (
    <span className="min-w-0">
      <span className="flex items-center gap-2">
        <span dir="auto" className="truncate text-left text-sm font-medium">{seller.businessName || seller.ownerName || "Unnamed seller"}</span>
        {seller.suspended && (
          <StatusBadge kind="seller" status="suspended" className="shrink-0" />
        )}
      </span>
      {seller.ownerEmail && <span className="block truncate text-xs text-muted-foreground">{seller.ownerEmail}</span>}
      {places.length > 0 && (
        <span className="block truncate text-xs text-muted-foreground" dir="ltr">
          {places.join(" · ")}
        </span>
      )}
    </span>
  );
}

/**
 * Find one seller by business or store name, subdomain or custom domain
 * (a pasted store link works too) and pick them.
 */
export function SellerPicker({
  seller,
  onPick,
  disabled,
}: {
  seller: SellerSearchResult | null;
  onPick: (seller: SellerSearchResult | null) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SellerSearchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, startSearching] = useTransition();
  const latest = useRef("");

  useEffect(() => {
    const term = query.trim();
    latest.current = term;
    // Short input shows the hint instead of the last results (see the render).
    if (term.length < SELLER_SEARCH_MIN) return;
    const timer = setTimeout(() => {
      startSearching(async () => {
        const result = await searchSellersAction(term);
        if (latest.current !== term) return; // A newer search is on its way.
        if (result.success) {
          setResults(result.data);
          setError(null);
        } else {
          setResults(null);
          setError(result.error);
        }
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  if (seller) {
    return (
      <div className="flex items-start justify-between gap-2 rounded-lg border border-primary p-2.5">
        <SellerLines seller={seller} />
        <Button variant="ghost" size="sm" onClick={() => onPick(null)} disabled={disabled} aria-label="Choose another seller">
          <X className="size-4" />
        </Button>
      </div>
    );
  }

  const term = query.trim();
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={SELLER_SEARCH_MAX}
          placeholder="Business or store name, nour.mytallaby.com, nour-shop.com"
          className="ps-8"
          dir="auto"
          disabled={disabled}
          aria-label="Search sellers"
        />
        {searching && (
          <LoaderCircle className="absolute end-2.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>
      {error ? (
        <p className="text-xs text-destructive-foreground">{error}</p>
      ) : term.length < SELLER_SEARCH_MIN ? (
        <p className="text-xs text-muted-foreground">Type at least {SELLER_SEARCH_MIN} letters, or paste a store link.</p>
      ) : results && results.length === 0 && !searching ? (
        <p className="text-xs text-muted-foreground">No seller matches “{term}”.</p>
      ) : results && results.length > 0 ? (
        <ul className="divide-y rounded-lg border">
          {results.map((result) => (
            <li key={result.id}>
              <button
                type="button"
                onClick={() => onPick(result)}
                disabled={disabled}
                className="flex w-full items-start p-2.5 text-start hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
              >
                <SellerLines seller={result} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
