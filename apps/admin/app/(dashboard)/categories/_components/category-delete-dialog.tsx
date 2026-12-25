"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { deleteCategory } from "@/actions/categories";
import { number } from "@/components/admin-ui";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import type { Category } from "../categories.types";

interface CategoryDeleteDialogProps {
  category: Category;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/** What stands in the way of deleting it; the server checks again. */
function blockers({ childrenCount, productCount }: Category): string[] {
  const out: string[] = [];
  if (childrenCount > 0) {
    out.push(`It has ${number(childrenCount)} ${childrenCount === 1 ? "sub-category" : "sub-categories"}. Delete or move them first.`);
  }
  if (productCount > 0) {
    out.push(`It has ${number(productCount)} ${productCount === 1 ? "product" : "products"}. Move them to another category first.`);
  }
  return out;
}

export function CategoryDeleteDialog({ category, open, onOpenChange, onSuccess }: CategoryDeleteDialogProps) {
  const [pending, startTransition] = useTransition();
  const blocked = blockers(category);

  const handleDelete = () =>
    startTransition(async () => {
      const result = await deleteCategory(category.id).catch(() => null);
      if (result?.success) {
        toast.success("Category deleted");
        onSuccess();
        onOpenChange(false);
      } else {
        toast.error(result?.error || "The category could not be deleted.");
      }
    });

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {blocked.length > 0 ? "You can't delete " : "Delete "}
            <bdi>{category.name}</bdi>
            {blocked.length > 0 ? " yet" : "?"}
          </DialogTitle>
          <DialogDescription>
            {blocked.length > 0
              ? "A category must be empty before it can be deleted."
              : "The category is deleted for good. This can't be undone."}
          </DialogDescription>
        </DialogHeader>

        {blocked.length > 0 && (
          <ul className="space-y-1 rounded-lg bg-destructive-soft px-4 py-3 text-sm">
            {blocked.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={pending || blocked.length > 0}>
            {pending ? "Deleting…" : "Delete category"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
