"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { FormAction } from "@/components/admin-ui";
import { reviewAppRequestAction } from "./app-requests.server";

/** Enable (one click) and Decline (asks first). A reviewed request can still move to the other answer. */
export function AppRequestActions({
  requestId,
  status,
  app,
  storeName,
}: {
  requestId: string;
  status: "requested" | "enabled" | "declined";
  app: string;
  storeName: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const waiting = status === "requested";

  const enable = () =>
    startTransition(async () => {
      const result = await reviewAppRequestAction({ requestId, decision: "enable" });
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });

  return (
    <>
      {status !== "enabled" && (
        <Button size="sm" variant={waiting ? "default" : "outline"} className={waiting ? "flex-1" : undefined} disabled={pending} onClick={enable}>
          Enable
        </Button>
      )}
      {status !== "declined" && (
        <FormAction
          label="Decline"
          className={waiting ? "flex-1" : undefined}
          title={
            <>
              Decline {app} for <bdi>{storeName}</bdi>?
            </>
          }
          description="Their Apps page shows the request as declined. You can enable it later."
          confirmLabel="Decline"
          destructive
          run={() => reviewAppRequestAction({ requestId, decision: "decline" })}
        />
      )}
    </>
  );
}
