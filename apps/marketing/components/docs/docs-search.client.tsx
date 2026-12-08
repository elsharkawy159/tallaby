"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { prepareDocsSearch, searchDocs, type DocsSearchEntry, type DocsSearchResult } from "@workspace/lib/docs/docs-search";
import { docsPath } from "@/lib/docs/docs-urls.lib";

const OpenSearchContext = React.createContext<() => void>(() => {});

type Index = ReturnType<typeof prepareDocsSearch>;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * Search over the static index of this language, which loads the first time it
 * opens. Ctrl/Cmd+K or "/" opens it; the arrows pick a result, Enter goes.
 */
export function DocsSearchProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("docs.search");
  const locale = useLocale();
  const router = useRouter();
  const dialog = React.useRef<HTMLDialogElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();
  const [index, setIndex] = React.useState<Index | "loading" | "failed" | null>(null);
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState(0);

  const results = React.useMemo(() => (Array.isArray(index) ? searchDocs(index, query) : []), [index, query]);

  const open = React.useCallback(() => {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    input.current?.select();
    setIndex((current) => {
      if (current !== null && current !== "failed") return current;
      fetch(docsPath(locale, "/search.json"))
        .then((response) => (response.ok ? (response.json() as Promise<DocsSearchEntry[]>) : Promise.reject(new Error(String(response.status)))))
        .then((entries) => setIndex(prepareDocsSearch(entries)))
        .catch(() => setIndex("failed"));
      return "loading";
    });
  }, [locale]);
  const close = () => dialog.current?.close();

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const shortcut = (event.ctrlKey || event.metaKey) && event.code === "KeyK";
      const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !isTyping(event.target);
      if (!shortcut && !slash) return;
      // Never on top of the open menu.
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      open();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const hrefOf = (result: DocsSearchResult) => docsPath(locale, result.path) + (result.heading ? `#${result.heading.id}` : "");
  const optionId = (position: number) => `${listId}-${position}`;

  function select(position: number) {
    setSelected(position);
    list.current?.children[position]?.scrollIntoView({ block: "nearest" });
  }

  function onInputKey(event: React.KeyboardEvent) {
    // An Arabic or other input method uses Enter and the arrows itself while composing.
    if (event.nativeEvent.isComposing || !results.length) return;
    if (event.key === "ArrowDown") select((selected + 1) % results.length);
    else if (event.key === "ArrowUp") select((selected - 1 + results.length) % results.length);
    else if (event.key === "Enter") {
      router.push(hrefOf(results[selected] ?? results[0]!));
      close();
    } else return;
    event.preventDefault();
  }

  const status =
    index === "failed" ? t("failed")
    : !Array.isArray(index) ? t("loading")
    : !query.trim() ? t("hint")
    : !results.length ? t("none", { query: query.trim() })
    : null;

  return (
    <OpenSearchContext value={open}>
      {children}
      <dialog
        ref={dialog}
        aria-label={t("label")}
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
        className="docs-search"
      >
        <div className="flex max-h-[inherit] flex-col">
          <div className="flex items-center gap-3 border-b border-line ps-4 pe-2">
            <Search className="size-[18px] flex-none text-ink-500" aria-hidden />
            <input
              ref={input}
              type="text"
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={results.length ? optionId(selected) : undefined}
              aria-label={t("label")}
              placeholder={t("label")}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelected(0);
              }}
              onKeyDown={onInputKey}
              className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink-900 outline-none placeholder:text-ink-500"
            />
            <button type="button" onClick={close} aria-label={t("close")} className="grid size-10 flex-none place-items-center rounded-lg text-ink-500 hover:bg-tint hover:text-ink-900">
              <X className="size-[18px]" aria-hidden />
            </button>
          </div>
          <p role="status" className={status ? "px-4 py-5 text-sm text-ink-500" : "sr-only"}>
            {status ?? t("count", { count: results.length })}
          </p>
          <div ref={list} id={listId} role="listbox" aria-label={t("label")} hidden={!results.length} className="docs-scroll min-h-0 overflow-y-auto overscroll-contain p-2">
            {results.map((result, position) => (
              <Link
                key={result.path}
                id={optionId(position)}
                role="option"
                aria-selected={position === selected}
                tabIndex={-1}
                href={hrefOf(result)}
                prefetch={false}
                onClick={close}
                onMouseMove={() => setSelected(position)}
                className="block rounded-lg px-3 py-2.5 aria-selected:bg-tint"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[15px] font-semibold text-ink-900">{result.title}</span>
                  <span className="flex-none text-xs text-ink-500">{result.section}</span>
                </span>
                <span className="mt-0.5 line-clamp-1 text-[13px] text-ink-600">{result.heading?.text ?? result.description}</span>
              </Link>
            ))}
          </div>
        </div>
      </dialog>
    </OpenSearchContext>
  );
}

/** Opens the search. `bar` looks like a field (header, home), `icon` is for small screens. */
export function DocsSearchTrigger({ variant, className }: { variant: "bar" | "icon"; className?: string }) {
  const t = useTranslations("docs.search");
  const open = React.use(OpenSearchContext);
  if (variant === "icon") {
    return (
      <button type="button" onClick={open} aria-haspopup="dialog" aria-label={t("label")} className={cn("grid size-10 place-items-center rounded-lg text-ink-600 hover:bg-tint hover:text-ink-900", className)}>
        <Search className="size-[18px]" aria-hidden />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      aria-haspopup="dialog"
      aria-keyshortcuts="/ Control+K Meta+K"
      className={cn(
        "flex h-10 items-center gap-2.5 rounded-lg border border-line-strong bg-surface ps-3 pe-2 text-start text-sm text-ink-500 hover:border-ink-400 hover:text-ink-700",
        className,
      )}
    >
      <Search className="size-4 flex-none" aria-hidden />
      <span className="flex-1 truncate">{t("label")}</span>
      <kbd aria-hidden className="hidden size-6 flex-none place-items-center rounded-md border border-line font-latin text-xs md:grid">
        /
      </kbd>
    </button>
  );
}
