"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Label } from "@workspace/ui/components/label";
import { Textarea } from "@workspace/ui/components/textarea";
import { setSouqProductHiddenAction, setSouqStoreHiddenAction } from "./souq-admin.server";

type ActionResult = { success: true; message: string } | { success: false; error: string };

function useRun() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (call: () => Promise<ActionResult>, done?: () => void) =>
    startTransition(async () => {
      const result = await call();
      if (result.success) {
        toast.success(result.message);
        done?.();
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  return { pending, run };
}

/** Hide / show one product on Tallaby Souq (an admin hide the seller can't undo). */
export function SouqProductButton({ productId, hiddenByAdmin }: { productId: string; hiddenByAdmin: boolean }) {
  const { pending, run } = useRun();
  const [open, setOpen] = useState(false);
  const call = (hidden: boolean) => () => setSouqProductHiddenAction({ productId, hidden });

  if (hiddenByAdmin) {
    return (
      <Button variant="outline" size="sm" disabled={pending} onClick={() => run(call(false))}>
        Show on Souq again
      </Button>
    );
  }
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Hide from Souq
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hide this product from Tallaby Souq?</DialogTitle>
            <DialogDescription>
              It stays in the seller&apos;s store. The seller sees &quot;Hidden by Tallaby&quot; and can&apos;t show it on Souq again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={pending} onClick={() => run(call(true), () => setOpen(false))}>
              Hide
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Hide / show a whole store on Tallaby Souq, with an optional reason (≤ 500). */
export function SouqStoreButton({ storeId, hidden, reasonMax }: { storeId: string; hidden: boolean; reasonMax: number }) {
  const { pending, run } = useRun();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  if (hidden) {
    return (
      <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => setSouqStoreHiddenAction({ storeId, hidden: false }))}>
        Show store on Souq again
      </Button>
    );
  }
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Hide store from Souq
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hide this store from Tallaby Souq?</DialogTitle>
            <DialogDescription>
              None of its products show on Souq. The store&apos;s own website keeps working. The seller sees &quot;Hidden by Tallaby&quot;.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="souq-store-reason">Reason (optional, for the audit log)</Label>
            <Textarea
              id="souq-store-reason"
              value={reason}
              maxLength={reasonMax}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
            />
            <p className="text-xs text-muted-foreground">
              {reason.length}/{reasonMax}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                run(
                  () => setSouqStoreHiddenAction({ storeId, hidden: true, reason }),
                  () => {
                    setOpen(false);
                    setReason("");
                  },
                )
              }
            >
              Hide store
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
