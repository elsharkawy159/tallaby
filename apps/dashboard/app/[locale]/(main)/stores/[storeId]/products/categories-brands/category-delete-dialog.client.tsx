"use client";

import { useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { deleteTaxonomyItem } from "./categories-brands.server";
import type { SellerTaxonomyItem } from "./categories-brands.dto";
import { taxonomyLabel } from "./categories-brands.lib";
import { CategoryPicker } from "./category-picker.client";
import type { DeleteCategoryChoices } from "./category-tree.dto";
import { categoryChoices, childTargets, siblingIds } from "./category-tree-view.lib";
import { useTaxonomyError } from "./taxonomy-parts.client";
import { useProductStoreId } from "../_components/product-store.client";

type DeleteProps = {
  item: SellerTaxonomyItem;
  items: SellerTaxonomyItem[];
  onClose: () => void;
  onDeleted: () => Promise<void>;
};

/**
 * Deletes a category. When it has products or categories inside, asks where
 * each go (default: no category, and up one level); they are never deleted.
 */
export function CategoryDeleteDialog({ item, ...props }: Omit<DeleteProps, "item"> & { item: SellerTaxonomyItem | null }) {
  return (
    <AlertDialog open={!!item} onOpenChange={(open) => !open && props.onClose()}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        {item && <DeleteQuestions key={item.id} item={item} {...props} />}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteQuestions({ item, items, onClose, onDeleted }: DeleteProps) {
  const t = useTranslations("categoriesBrands");
  const locale = useLocale();
  const storeId = useProductStoreId();
  const showError = useTaxonomyError("category");
  const [productsTo, setProductsTo] = useState<string | null>(null);
  const [childrenTo, setChildrenTo] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { id, ownProductCount: productCount } = item;
  const { childCount, productChoices, childChoices } = useMemo(
    () => ({
      childCount: siblingIds(items, id).length,
      productChoices: categoryChoices(items, locale, new Set(items.filter((i) => i.id !== id).map((i) => i.id))),
      childChoices: categoryChoices(items, locale, childTargets(items, id)),
    }),
    [id, items, locale],
  );

  const confirm = () => {
    startTransition(async () => {
      const choices: DeleteCategoryChoices = { productsTo, childrenTo: childrenTo ?? "up" };
      const result = await deleteTaxonomyItem(storeId, "category", id, choices);
      if (!result.success) return showError(result.error);
      toast.success(t("deleted"));
      await onDeleted();
      onClose();
    });
  };

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{t("deleteTitle", { name: taxonomyLabel(item, locale) })}</AlertDialogTitle>
        <AlertDialogDescription>{t(productCount || childCount ? "deleteCategory.body" : "deleteCategory.emptyBody")}</AlertDialogDescription>
      </AlertDialogHeader>
      {productCount > 0 && (
        <CategoryPicker
          label={t("deleteCategory.products", { count: productCount })}
          noneLabel={t("products.none")}
          choices={productChoices}
          value={productsTo}
          onChange={setProductsTo}
          disabled={isPending}
        />
      )}
      {childCount > 0 && (
        <CategoryPicker
          label={t("deleteCategory.children", { count: childCount })}
          noneLabel={t("deleteCategory.up")}
          choices={childChoices}
          value={childrenTo}
          onChange={setChildrenTo}
          disabled={isPending}
        />
      )}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending}>{t("cancel")}</AlertDialogCancel>
        <AlertDialogAction
          onClick={(e) => {
            e.preventDefault();
            confirm();
          }}
          disabled={isPending}
          className="bg-destructive text-white hover:bg-destructive/90"
        >
          {isPending && <LoaderCircle className="size-4 animate-spin" />}
          {t("delete")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}
