"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { CircleCheck, CircleX, Flag, MoreHorizontal } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { updateReviewStatus } from "@/actions/products";
import { DataTable, EmptyState, Pill, StatusBadge, date, dateTime, statusMeta } from "@/components/admin-ui";
import type { ProductReviewRow, ReviewStatus } from "../products.types";
import { ProductImage } from "./product-image";
import { RatingStars } from "./rating-stars";

const REVIEW_STATUSES = ["approved", "pending", "rejected", "flagged"] as const satisfies readonly ReviewStatus[];

export function ProductReviewsTable({ reviews }: { reviews: ProductReviewRow[] }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Stays pending until the fresh reviews are on screen.
  const [isUpdating, startTransition] = useTransition();
  const selected = reviews.find((review) => review.id === selectedId);

  const setStatus = (reviewId: string, status: ReviewStatus) =>
    startTransition(async () => {
      const result = await updateReviewStatus(reviewId, status).catch(() => null);
      if (!result?.success) {
        toast.error(result?.error || "Failed to update review");
        return;
      }
      toast.success(`Review: ${statusMeta("review", status).label.toLowerCase()}`);
      router.refresh();
    });

  const columns: ColumnDef<ProductReviewRow>[] = [
    {
      id: "title",
      accessorFn: (review) => `${review.title ?? ""} ${review.comment ?? ""}`,
      header: "Review",
      cell: ({ row: { original: review } }) => (
        <button
          type="button"
          onClick={() => setSelectedId(review.id)}
          className="flex max-w-full min-w-0 flex-col items-start gap-0.5 text-left hover:underline sm:max-w-52"
        >
          <RatingStars rating={review.rating} />
          {review.title && <span className="max-w-full truncate font-medium">{review.title}</span>}
          <span className="max-w-full truncate text-muted-foreground">{review.comment || (review.title ? "" : "No text")}</span>
        </button>
      ),
    },
    {
      accessorKey: "userName",
      header: "Customer",
      cell: ({ row: { original: review } }) => (
        <div className="flex max-w-36 flex-col items-start gap-0.5 max-sm:items-end">
          <span className="max-w-full truncate" title={review.userEmail || undefined}>{review.userName}</span>
          <ReviewOrigin review={review} />
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge kind="review" status={row.original.status} />,
    },
    {
      accessorKey: "createdAt",
      header: "Date",
      cell: ({ row }) => <span className="whitespace-nowrap">{date(row.original.createdAt)}</span>,
    },
    {
      id: "actions",
      meta: { sticky: true },
      cell: ({ row: { original: review } }) => (
        <div className="flex items-center justify-end gap-1">
          {review.status === "pending" && (
            <Button variant="outline" size="sm" disabled={isUpdating} onClick={() => setStatus(review.id, "approved")}>
              Approve
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Open menu">
                <MoreHorizontal className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setSelectedId(review.id)}>View review</DropdownMenuItem>
              {review.status !== "approved" && (
                <DropdownMenuItem disabled={isUpdating} onClick={() => setStatus(review.id, "approved")}>
                  <CircleCheck className="size-4 text-success" aria-hidden />
                  Approve review
                </DropdownMenuItem>
              )}
              {review.status !== "rejected" && (
                <DropdownMenuItem disabled={isUpdating} onClick={() => setStatus(review.id, "rejected")}>
                  <CircleX className="size-4 text-destructive-foreground" aria-hidden />
                  Reject review
                </DropdownMenuItem>
              )}
              {review.status !== "flagged" && (
                <DropdownMenuItem disabled={isUpdating} onClick={() => setStatus(review.id, "flagged")}>
                  <Flag className="size-4 text-accent-ink" aria-hidden />
                  Flag for review
                </DropdownMenuItem>
              )}
              {review.status !== "pending" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled={isUpdating} onClick={() => setStatus(review.id, "pending")}>
                    Mark as pending
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];

  if (reviews.length === 0) return <EmptyState title="No reviews for this product yet." />;

  return (
    <>
      <DataTable
        columns={columns}
        data={reviews}
        getRowId={(review) => review.id}
        enableRowSelection={false}
        emptyMessage="No reviews match."
        searchableColumns={[
          { id: "title", title: "Text" },
          { id: "userName", title: "customer" },
        ]}
        filterableColumns={[
          {
            id: "status",
            title: "Status",
            options: REVIEW_STATUSES.map((value) => ({ value, label: statusMeta("review", value).label })),
          },
        ]}
      />

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle dir="auto" className="text-left [overflow-wrap:anywhere]">
                  {selected.title || "Review"}
                </DialogTitle>
                <DialogDescription className="text-left">
                  {selected.userName} · {dateTime(selected.createdAt)}
                </DialogDescription>
              </DialogHeader>
              <div className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <RatingStars rating={selected.rating} />
                  <StatusBadge kind="review" status={selected.status} />
                  <ReviewOrigin review={selected} />
                </div>
                <p dir="auto" className="rounded-lg bg-muted p-4 text-sm whitespace-pre-line [overflow-wrap:anywhere]">
                  {selected.comment || "No text"}
                </p>
                {selected.images.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    {selected.images.map((image, index) => (
                      <ProductImage key={index} image={image} alt={`Review photo ${index + 1}`} sizes="96px" className="size-24" />
                    ))}
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="soft" onClick={() => setSelectedId(null)}>
                  Close
                </Button>
                {selected.status !== "rejected" && (
                  <Button variant="outline" disabled={isUpdating} onClick={() => setStatus(selected.id, "rejected")}>
                    Reject
                  </Button>
                )}
                {selected.status !== "approved" && (
                  <Button disabled={isUpdating} onClick={() => setStatus(selected.id, "approved")}>
                    Approve
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ReviewOrigin({ review }: { review: ProductReviewRow }) {
  if (review.addedBySeller) return <Pill>Added by the seller</Pill>;
  return review.isVerifiedPurchase ? <Pill tone="success">Verified purchase</Pill> : null;
}
