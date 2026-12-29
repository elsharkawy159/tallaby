"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { cn } from "@workspace/ui/lib/utils";

/** The list beside the open conversation. Small screens show one of them; an open conversation takes the whole screen there. */
export function ChatFrame({ list, children }: { list: React.ReactNode; children: React.ReactNode }) {
  const open = useSelectedLayoutSegment() !== null;
  return (
    <div className="grid grid-cols-[340px_minmax(0,1fr)] max-[1020px]:grid-cols-1 min-[1021px]:h-[calc(100dvh-8px)]">
      <aside className={cn("flex min-h-0 min-w-0 flex-col border-e border-(--s-line) bg-(--s-surface) min-[1021px]:rounded-s-3xl max-[1020px]:min-h-[calc(100dvh-132px-env(safe-area-inset-bottom))] max-[1020px]:border-0", open && "max-[1020px]:hidden")}>{list}</aside>
      <div className={cn("min-h-0 min-w-0", open ? "bg-(--background) max-[1020px]:fixed max-[1020px]:inset-0 max-[1020px]:z-[45]" : "max-[1020px]:hidden")}>{children}</div>
    </div>
  );
}
