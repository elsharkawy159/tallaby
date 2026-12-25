"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import type { AdminActionResult } from "../_lib/saas-admin.server";
import { retryJobAction, setJobOutboxAction } from "./system.server";

function useAdminAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<AdminActionResult>) =>
    startTransition(async () => {
      const result = await action();
      if (result.success) toast.success(result.message);
      else toast.error(result.error);
      router.refresh();
    });
  return { pending, run };
}

export function RetryJobButton({ id }: { id: string }) {
  const { pending, run } = useAdminAction();
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => retryJobAction(id))}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      Retry
    </Button>
  );
}

export function OutboxSwitchButton({ on }: { on: boolean }) {
  const { pending, run } = useAdminAction();
  return (
    <Button variant={on ? "outline" : "default"} disabled={pending} onClick={() => run(() => setJobOutboxAction(!on))}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {on ? "Turn off" : "Turn on"}
    </Button>
  );
}
