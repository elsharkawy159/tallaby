"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@workspace/ui/lib/utils";

export async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`Copied ${value}`);
  } catch {
    toast.error("Couldn't copy to clipboard");
  }
}

/** A small icon button that copies a number or a code. */
export function CopyButton({ value, className }: { value: string; className?: string }) {
  return (
    <button
      type="button"
      aria-label={`Copy ${value}`}
      title="Copy"
      onClick={() => copyText(value)}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <Copy className="size-3.5" aria-hidden />
    </button>
  );
}
