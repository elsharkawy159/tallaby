"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { approveAllPendingProducts } from "@/actions/products";
import { number } from "@/components/admin-ui";
import { approveAllQuestion } from "../products.lib";

/** Publishes every waiting product, after saying how many. */
export function ApproveAllButton({ pending }: { pending: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isApproving, startTransition] = useTransition();
  const { title, description } = approveAllQuestion(pending);

  const approve = () =>
    startTransition(async () => {
      const result = await approveAllPendingProducts().catch(() => null);
      if (!result?.success || !result.data) {
        toast.error(result?.error || "The products could not be approved. Try again.");
        return;
      }
      const { count } = result.data;
      if (count === 0) toast.info("Nothing was waiting any more");
      else toast.success(`${number(count)} ${count === 1 ? "product" : "products"} published`);
      setOpen(false);
      router.refresh();
    });

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <CheckCheck className="size-4" aria-hidden />
        Approve all {number(pending)}
      </Button>
      <AlertDialog open={open} onOpenChange={(next) => !isApproving && setOpen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isApproving}>Cancel</AlertDialogCancel>
            <Button onClick={approve} disabled={isApproving}>
              {isApproving ? "Publishing…" : `Publish ${number(pending)}`}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
