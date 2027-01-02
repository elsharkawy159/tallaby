"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { storeHostname } from "@workspace/lib/storefront";
import { Button } from "@workspace/ui/components/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@workspace/ui/components/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/ui/components/dialog";
import { searchAdmin, type AdminSearchResults } from "@/actions/search";
import { dateTime } from "@/components/admin-ui/format";
import { StatusBadge } from "@/components/admin-ui/pill";
import { EntityAvatar } from "../entity/entity-avatar";
import type { AdminRole } from "@/lib/auth/middleware-types";
import { findPages, serverQuery } from "./command-search.lib";

const DEBOUNCE_MS = 250;
/** The kit's "selected" look, instead of the shared component's orange. */
const ITEM = "data-[selected=true]:bg-primary-soft data-[selected=true]:text-foreground";

/** The top bar's search button and its dialog (Ctrl K or ⌘K): pages, sellers, stores and orders. */
export function CommandSearch({ role }: { role: AdminRole }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // The blog editor uses Ctrl K for links and marks the event handled.
      if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setOpen((current) => !current);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setOpen(true)}
        className="h-9 w-full max-w-md min-w-0 shrink justify-start gap-2 px-3 font-normal text-muted-foreground"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="truncate sm:hidden">Search</span>
        <span className="hidden truncate sm:inline">Search sellers, stores, orders…</span>
        <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-sans text-[11px] sm:inline">Ctrl K</kbd>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="top-4 translate-y-0 gap-0 overflow-hidden p-0 sm:top-[12vh] sm:max-w-xl">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <DialogDescription className="sr-only">Find a page, a seller, a store or an order.</DialogDescription>
          <SearchPanel role={role} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Mounted while the dialog is open, so each search starts empty. `vimBindings` off: cmdk would take Ctrl K for "previous". */
function SearchPanel({ role, onDone }: { role: AdminRole; onDone: () => void }) {
  const router = useRouter();
  const [text, setText] = useState("");
  /** The answer to `query`, or "error". Shown only while it is still what is typed. */
  const [answer, setAnswer] = useState<{ query: string; results: AdminSearchResults | "error" } | null>(null);
  const latest = useRef<string | null>(null);

  const query = serverQuery(text);
  useEffect(() => {
    latest.current = query;
    if (!query) return;
    const timer = window.setTimeout(async () => {
      const results = await searchAdmin(query).catch(() => "error" as const);
      if (latest.current === query) setAnswer({ query, results });
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => () => void (latest.current = null), []);

  const current = query && answer?.query === query ? answer.results : null;
  const found = current && current !== "error" ? current : null;
  const searching = query !== null && current === null;
  const failed = current === "error" || found?.failed === true;
  const pages = findPages(text, role);

  const go = (href: string) => {
    onDone();
    router.push(href);
  };

  return (
    <Command shouldFilter={false} vimBindings={false} label="Search" className="[&_[data-slot=command-input-wrapper]]:h-12">
      <CommandInput value={text} onValueChange={setText} placeholder="Seller, store, phone, order or page" maxLength={100} />
      <CommandList className="max-h-[min(28rem,calc(100dvh-6rem))] py-1">
        {!searching && !failed && <CommandEmpty>Nothing found.</CommandEmpty>}
        {pages.length > 0 && (
          <CommandGroup heading="Pages">
            {pages.map((page) => (
              <CommandItem className={ITEM} key={page.href} value={`page:${page.href}`} onSelect={() => go(page.href)}>
                <page.link.icon aria-hidden />
                <span className="truncate">{page.title}</span>
                <Side>{page.link.title === page.title ? page.section.title : page.link.title}</Side>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {found && found.sellers.length > 0 && (
          <CommandGroup heading="Sellers">
            {found.sellers.map((seller) => (
              <CommandItem className={ITEM} key={seller.id} value={`seller:${seller.id}`} onSelect={() => go(`/sellers/${seller.id}`)}>
                <EntityAvatar name={seller.businessName || seller.ownerName || "Seller"} seed={seller.id} size="sm" />
                <Lines title={seller.businessName || seller.ownerName || "Seller with no name"} line={seller.ownerEmail} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {found && found.stores.length > 0 && (
          <CommandGroup heading="Stores">
            {found.stores.map((store) => (
              <CommandItem className={ITEM} key={store.id} value={`store:${store.id}`} onSelect={() => go(`/stores/${store.id}`)}>
                <EntityAvatar kind="store" name={store.name} seed={store.id} size="sm" />
                <Lines title={store.name} line={storeHostname(store.subdomain, store.customDomain)} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {found && found.orders.length > 0 && (
          <CommandGroup heading="Orders">
            {found.orders.map((order) => (
              <CommandItem className={ITEM} key={order.id} value={`order:${order.id}`} onSelect={() => go(`/orders/${order.id}`)}>
                <Lines title={order.orderNumber} before={dateTime(order.createdAt)} line={order.storeName} />
                <StatusBadge kind="order" status={order.status} className="ml-auto shrink-0" />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <div role="status" className="px-3 text-sm text-muted-foreground">
          {searching && <p className="py-3">Searching…</p>}
          {failed && <p className="py-3">Some results could not be loaded. Try again in a moment.</p>}
        </div>
      </CommandList>
    </Command>
  );
}

function Side({ children }: { children: string }) {
  return <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">{children}</span>;
}

/** A name over one quiet line, `before` staying whole; an Arabic name is cut at its end. */
function Lines({ title, before, line }: { title: string; before?: string; line: string | null }) {
  return (
    <span className="min-w-0 flex-1">
      <span dir="auto" className="block truncate text-left font-medium">
        {title}
      </span>
      <span className="flex gap-2 text-xs text-muted-foreground">
        {before && <span className="shrink-0">{before}</span>}
        {line && (
          <span dir="auto" className="min-w-0 truncate text-left">
            {line}
          </span>
        )}
      </span>
    </span>
  );
}
