"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { setStoreChatPilotAction } from "./store-chat-pilot.server";

export function StoreChatPilotButton({ storeId, pilot }: { storeId: string; pilot: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const change = () =>
    startTransition(async () => {
      const result = await setStoreChatPilotAction({ storeId, pilot: !pilot });
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });

  return (
    <Button variant={pilot ? "outline" : "default"} size="sm" className="self-start" onClick={change} disabled={pending}>
      {pending ? "Saving…" : pilot ? "Remove from the pilot" : "Add to the pilot"}
    </Button>
  );
}
