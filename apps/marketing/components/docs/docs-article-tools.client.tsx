"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";

const RESET_MS = 1600;

/** Copies the page's Markdown twin, ready to paste into an AI chat. */
export function CopyMarkdownButton({ href }: { href: string }) {
  const t = useTranslations("docs.copy");
  const [state, setState] = React.useState<"markdown" | "copied" | "failed">("markdown");

  React.useEffect(() => {
    if (state === "markdown") return;
    const timer = setTimeout(() => setState("markdown"), RESET_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    const text = fetch(href).then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.text();
    });
    try {
      // Safari only allows a copy that starts inside the click, so the text goes in as a promise.
      const blob = text.then((value) => new Blob([value], { type: "text/plain" }));
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  const Icon = state === "copied" ? Check : Copy;
  return (
    <button type="button" onClick={copy} aria-live="polite" className="inline-flex items-center gap-1.5 py-1 hover:text-ink-900">
      <Icon className="size-3.5" aria-hidden />
      {t(state)}
    </button>
  );
}

/** Makes the copy buttons of the code blocks work. The blocks are server-made HTML, so one listener serves them all. */
export function CodeCopyListener() {
  const t = useTranslations("docs.copy");
  const copied = t("copied");
  const failed = t("failed");

  React.useEffect(() => {
    async function onClick(event: MouseEvent) {
      const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-copy-code]") : null;
      if (!button || button.dataset.busy) return;
      const label = button.textContent;
      const code = button.closest(".docs-code")?.querySelector("pre")?.textContent ?? "";
      button.dataset.busy = "true";
      let done = false;
      try {
        await navigator.clipboard.writeText(code);
        done = true;
      } catch {
        // No clipboard permission: say so instead of pretending.
      }
      button.textContent = done ? copied : failed;
      setTimeout(() => {
        button.textContent = label;
        delete button.dataset.busy;
      }, RESET_MS);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [copied, failed]);

  return null;
}
