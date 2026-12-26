"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { FormAction } from "@/components/admin-ui";
import { retryJobAction, setJobOutboxAction } from "./system.server";

export function RetryJobButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const retry = () =>
    startTransition(async () => {
      const result = await retryJobAction(id);
      if (result.success) toast.success(result.message);
      else toast.error(result.error);
      router.refresh();
    });
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={retry}>
      {pending && <LoaderCircle className="animate-spin" aria-hidden />}
      Retry
    </Button>
  );
}

/** It changes how every store's order messages are sent, so it says so first. */
export function OutboxSwitchButton({ on }: { on: boolean }) {
  return (
    <FormAction
      label={on ? "Turn off" : "Turn on"}
      variant={on ? "outline" : "default"}
      title={on ? "Turn after-order work off for all stores?" : "Turn after-order work on for all stores?"}
      description={
        on
          ? "New orders in every store go back to one try. If an email, a WhatsApp message, a download link or a Bosta shipment fails, the shopper or the seller doesn't get it. Work saved already is still done."
          : "The emails, WhatsApp message, download links and Bosta shipment of every new order, in every store, are saved with the order and tried again when they fail."
      }
      confirmLabel={on ? "Turn off" : "Turn on"}
      destructive={on}
      run={() => setJobOutboxAction(!on)}
    />
  );
}
