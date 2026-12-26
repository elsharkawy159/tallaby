"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";
import { ADMIN_DEFAULT_REASON, ADMIN_REASON_MAX, reasonOrDefault } from "@workspace/lib/admin";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "@workspace/ui/lib/utils";
import { FormAction, money } from "@/components/admin-ui";
import {
  adjustTallabyPayWalletAction,
  freezeTallabyPayWalletAction,
  unfreezeTallabyPayWalletAction,
} from "../tallaby-pay.server";

/** Freeze keeps its reason: the seller reads it on their Earnings page. */
export function FreezeAction({
  walletId,
  frozen,
  storeName,
  sellerName,
}: {
  walletId: string;
  frozen: boolean;
  storeName: string;
  sellerName: string;
}) {
  const seller = <bdi className="font-medium text-foreground">{sellerName}</bdi>;
  return frozen ? (
    <FormAction
      label="Unfreeze"
      title={
        <>
          Unfreeze the earnings of <bdi>{storeName}</bdi>?
        </>
      }
      description={<>{seller} can ask for withdrawals again, and you can mark open ones paid.</>}
      confirmLabel="Unfreeze"
      run={() => unfreezeTallabyPayWalletAction({ walletId, reason: ADMIN_DEFAULT_REASON })}
    />
  ) : (
    <FormAction
      label="Freeze"
      title={
        <>
          Freeze the earnings of <bdi>{storeName}</bdi>?
        </>
      }
      description={
        <>
          No new withdrawal request and no Mark paid until you unfreeze. Sales, delivery and refunds still post. {seller} sees your reason
          on their Earnings page.
        </>
      }
      fields={[{ name: "reason", label: "Reason", multiline: true, placeholder: "For example: an open chargeback" }]}
      confirmLabel="Freeze"
      destructive
      run={(values) => freezeTallabyPayWalletAction({ walletId, reason: values.reason ?? "" })}
    />
  );
}

/**
 * Adds to or takes from a store's available earnings (for example a chargeback
 * fee, owner Q8). A fresh key per opening makes a double click post one entry.
 */
export function AdjustAction({ walletId, storeName, available }: { walletId: string; storeName: string; available: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [direction, setDirection] = useState<"debit" | "credit">("debit");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const ready = /^\d{1,8}(\.\d{1,2})?$/.test(amount.trim()) && Number(amount) > 0;

  const openDialog = () => {
    setKey(crypto.randomUUID());
    setDirection("debit");
    setAmount("");
    setNote("");
    setOpen(true);
  };

  const submit = () =>
    startTransition(async () => {
      const result = await adjustTallabyPayWalletAction({ walletId, key, direction, amount: amount.trim(), reason: reasonOrDefault(note) });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    });

  return (
    <>
      <Button variant="outline" size="sm" onClick={openDialog}>
        Adjust
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="leading-snug">
              Adjust the earnings of <bdi>{storeName}</bdi>
            </DialogTitle>
            <DialogDescription>
              Changes available earnings (now {money(available)}). It may go below zero; new sales cover it. The change is logged.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Direction">
              {(["debit", "credit"] as const).map((value) => (
                <Button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={direction === value}
                  variant="neutral"
                  className={cn("px-3", direction === value && "border-transparent bg-primary-soft text-primary-ink hover:bg-primary-soft")}
                  onClick={() => setDirection(value)}
                >
                  {value === "debit" ? "Take money" : "Add money"}
                </Button>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tp-adjust-amount">Amount (EGP)</Label>
              <Input
                id="tp-adjust-amount"
                inputMode="decimal"
                value={amount}
                maxLength={12}
                placeholder="50.00"
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tp-adjust-note">
                Note <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="tp-adjust-note"
                dir="auto"
                rows={3}
                maxLength={ADMIN_REASON_MAX}
                value={note}
                placeholder="For example: EasyKash chargeback fee for order #1042"
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant={direction === "debit" ? "destructive" : "default"} onClick={submit} disabled={pending || !ready}>
              {pending && <LoaderCircle className="animate-spin" aria-hidden />}
              {direction === "debit" ? "Take" : "Add"} {ready ? money(amount.trim()) : "money"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
