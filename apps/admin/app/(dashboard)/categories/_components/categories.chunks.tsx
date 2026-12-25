"use client";

import { useState } from "react";
import Link from "next/link";
import { Edit, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { updateCategory } from "@/actions/categories";
import { Pill, number } from "@/components/admin-ui";
import { ImageUploadCell } from "@/components/image-upload-cell";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@workspace/ui/components/accordion";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import { categoryName } from "../categories.lib";
import type { Category, Locale } from "../categories.types";
import { CategoryAddDialog } from "./category-add-dialog";
import { CategoryDeleteDialog } from "./category-delete-dialog";
import { CategoryEditDialog } from "./category-edit-dialog";
import { useCategoryChildren } from "./use-category-children";

interface TreeProps {
  locale: Locale;
  /** Reads the tree again after a change. */
  onRefresh: () => void;
  expandedIds: string[];
  scrollToCategoryId: string | null;
}

const count = (value: number, one: string, many: string) => `${number(value)} ${value === 1 ? one : many}`;

/** One category: its photo, name and counts, its actions, and its branch when it has one. */
function CategoryItem({ category, parent, ...tree }: TreeProps & { category: Category; parent?: Category }) {
  const { locale, onRefresh, expandedIds, scrollToCategoryId } = tree;
  const [dialog, setDialog] = useState<"add" | "edit" | "delete" | null>(null);
  const hasChildren = category.childrenCount > 0;
  const name = categoryName(category, locale);

  const info = (
    <div className="min-w-0 flex-1 text-left text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span dir="auto" className="max-w-full truncate text-left font-medium" title={name}>
          {name}
        </span>
        {category.level === 1 && <Pill>Main</Pill>}
        {category.productKind === "digital" && <Pill>Digital</Pill>}
        <Pill>{count(category.productCount, "product", "products")}</Pill>
        {hasChildren && <Pill tone="primary">{count(category.childrenCount, "sub-category", "sub-categories")}</Pill>}
      </div>
      <div className="truncate text-xs font-normal text-muted-foreground" title={category.slug ?? undefined}>
        {category.slug || "—"}
      </div>
    </div>
  );

  const row = (
    <div
      data-category-id={category.id}
      className={cn(
        "flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted",
        scrollToCategoryId === category.id && "bg-primary-soft hover:bg-primary-soft",
      )}
    >
      <ImageUploadCell
        value={category.imageUrl}
        bucket="categories"
        onSave={(path) => updateCategory(category.id, { imageUrl: path })}
        onSuccess={onRefresh}
        alt={name}
        size="sm"
        className="shrink-0"
      />
      <div className="min-w-0 flex-1">
        {hasChildren ? (
          <AccordionTrigger className="min-w-0 items-center gap-2 bg-transparent px-1 py-1! hover:no-underline">{info}</AccordionTrigger>
        ) : (
          <div className="px-1 py-1">{info}</div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="soft" size="icon" className="hidden size-8 sm:inline-flex" onClick={() => setDialog("add")} title="Add sub-category">
          <Plus className="size-4" aria-hidden />
          <span className="sr-only">Add sub-category to {name}</span>
        </Button>
        <Button variant="soft" size="icon" className="hidden size-8 sm:inline-flex" onClick={() => setDialog("edit")} title="Edit category">
          <Edit className="size-4" aria-hidden />
          <span className="sr-only">Edit {name}</span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="soft" size="icon" className="size-8">
              <MoreHorizontal className="size-4" aria-hidden />
              <span className="sr-only">Open menu</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel dir="auto" className="max-w-56 truncate text-left">{name}</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href={`/products?categoryId=${category.id}`} title="Products filed right under this category">
                View products
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDialog("add")}>
              <Plus aria-hidden />
              Add sub-category
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDialog("edit")}>
              <Edit aria-hidden />
              Edit category
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}>
              <Trash2 aria-hidden />
              Delete category
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  const dialogProps = {
    onOpenChange: (open: boolean) => !open && setDialog(null),
    onSuccess: onRefresh,
  };

  return (
    <>
      {hasChildren ? (
        <AccordionItem value={category.id} className="border-none">
          {row}
          <AccordionContent className="border-l pb-2 pl-1 sm:ml-4 sm:pl-2">
            {expandedIds.includes(category.id) && <CategoryBranch category={category} {...tree} />}
          </AccordionContent>
        </AccordionItem>
      ) : (
        row
      )}
      <CategoryEditDialog category={category} parent={parent} open={dialog === "edit"} locale={locale} {...dialogProps} />
      <CategoryAddDialog parentId={category.id} open={dialog === "add"} locale={locale} {...dialogProps} />
      <CategoryDeleteDialog category={category} open={dialog === "delete"} {...dialogProps} />
    </>
  );
}

/** What is under an open category; it loads the first time the category opens. */
function CategoryBranch({ category, ...tree }: TreeProps & { category: Category }) {
  const { data: children, isError, refetch } = useCategoryChildren(category.id);
  if (children) {
    if (children.length === 0) return <p className="p-2 text-sm text-muted-foreground">No sub-categories.</p>;
    return children.map((child) => <CategoryItem key={child.id} category={child} parent={category} {...tree} />);
  }
  if (isError) {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-3 p-2 text-sm">
        The sub-categories could not be loaded.
        <Button size="sm" variant="neutral" onClick={() => void refetch()}>
          Try again
        </Button>
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

/** The main categories, those with a branch first. */
export function CategoryTree({
  rootCategories,
  onExpandedIdsChange,
  ...tree
}: TreeProps & { rootCategories: Category[]; onExpandedIdsChange: (ids: string[]) => void }) {
  const ordered = [
    ...rootCategories.filter((category) => category.childrenCount > 0),
    ...rootCategories.filter((category) => category.childrenCount === 0),
  ];
  return (
    <Accordion type="multiple" value={tree.expandedIds} onValueChange={onExpandedIdsChange}>
      {ordered.map((category) => (
        <CategoryItem key={category.id} category={category} {...tree} />
      ))}
    </Accordion>
  );
}
