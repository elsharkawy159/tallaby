"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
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
import { toAsciiDigits } from "@/components/form/form-ui";
import { bulkSetWeightAction } from "./products-list.server";
import { useProductStoreId } from "./product-store.client";
import { MAX_SET_WEIGHT_ITEMS, weightInputToGrams, type WeightInputUnit } from "./set-weight.lib";

/** "Set weight" on the selected products (ROADMAP.md F-150f). */
export function SetWeightDialog({
  open,
  onOpenChange,
  ids,
  onApplied,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ids: string[];
  onApplied: () => void;
}) {
  const t = useTranslations("products.list.setWeight");
  const tUnits = useTranslations("productForm.price.units");
  const storeId = useProductStoreId();
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState<WeightInputUnit>("kg");
  const [isPending, startTransition] = useTransition();
  const grams = weightInputToGrams(value, unit);
  const tooMany = ids.length > MAX_SET_WEIGHT_ITEMS;

  const apply = () => {
    if (grams === null || tooMany) return;
    startTransition(async () => {
      const res = await bulkSetWeightAction(storeId, ids, grams);
      if (!res.success) {
        toast.error(res.error === "too_many" ? t("tooMany", { max: MAX_SET_WEIGHT_ITEMS }) : t("failed"));
        return;
      }
      toast.success(t("done", { count: res.updated }));
      setValue("");
      onOpenChange(false);
      onApplied();
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("title", { count: ids.length })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="bulk-weight">{t("label")}</Label>
          <div className="flex gap-2">
            <Input
              id="bulk-weight"
              value={value}
              onChange={(e) => setValue(toAsciiDigits(e.target.value.replace(/٫/g, ".")).replace(/[^\d.]/g, "").slice(0, 9))}
              inputMode="decimal"
              dir="ltr"
              placeholder="0"
              className="flex-1"
              autoFocus
            />
            <select
              aria-label={t("unit")}
              value={unit}
              onChange={(e) => setUnit(e.target.value as WeightInputUnit)}
              className="h-(--s-h-sm) cursor-pointer rounded-md border border-input bg-transparent px-2 text-sm"
            >
              <option value="kg">{tUnits("kg")}</option>
              <option value="g">{tUnits("g")}</option>
            </select>
          </div>
          {tooMany && <p className="text-xs font-semibold text-destructive">{t("tooMany", { max: MAX_SET_WEIGHT_ITEMS })}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button disabled={isPending || grams === null || tooMany} onClick={apply}>
            {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {t("apply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
