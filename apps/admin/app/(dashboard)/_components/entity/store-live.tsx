import { Pill } from "@/components/admin-ui/pill";
import { cn } from "@workspace/ui/lib/utils";
import type { StoreLive } from "./store-live.lib";

/** Live or Offline, coloured by how bad the reason is. The reason itself is `state.detail`. */
export function StoreLivePill({ state, className }: { state: StoreLive; className?: string }) {
  return (
    <Pill tone={state.tone} className={cn("shrink-0", className)}>
      {state.live ? "Live" : "Offline"}
    </Pill>
  );
}
