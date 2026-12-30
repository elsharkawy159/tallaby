"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { Dialog, DialogContent, DialogTitle } from "./dialog";

/** A theme's live demo over the page (F-122j): it has no address of its own to open in a tab. `src` is a `themeDemoSrc`; null is closed. */
export function ThemeDemoDialog({ src, title, closeLabel, onClose }: { src: string | null; title: string; closeLabel: string; onClose: () => void }) {
  const [loaded, setLoaded] = React.useState<string | null>(null);
  return (
    <Dialog open={src !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        closeLabel={closeLabel}
        aria-describedby={undefined}
        className="sui-no-sheet h-dvh max-h-dvh w-screen max-w-none grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-none border-0 p-0 sm:max-w-none"
      >
        <DialogTitle className="flex h-13 items-center truncate border-b ps-4 pe-14 text-sm">{title}</DialogTitle>
        <div className="relative">
          {src && (
            <iframe key={src} src={src} title={title} onLoad={() => setLoaded(src)} className={cn("size-full border-0 bg-white transition-opacity", loaded !== src && "opacity-0")} />
          )}
          {loaded !== src && <Loader2 className="absolute top-1/2 left-1/2 size-5 -translate-1/2 animate-spin text-muted-foreground" aria-hidden />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
