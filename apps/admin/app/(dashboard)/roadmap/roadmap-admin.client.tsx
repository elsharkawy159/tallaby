"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EllipsisVertical, ExternalLink, Plus, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import {
  ROADMAP_ADMIN_CATEGORIES,
  ROADMAP_ADMIN_STATUSES,
  ROADMAP_CATEGORY_LABELS,
  ROADMAP_STATUS_LABELS,
  type RoadmapAdminStatus,
} from "@workspace/lib/admin";
import type { AdminRoadmapCard } from "@workspace/lib/admin/server";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { FilterBar, NameLink, Pill, date, number } from "@/components/admin-ui";
import { sellerHref } from "../_components/entity/entity-href.lib";
import { RoadmapCardDialog } from "./roadmap-card-dialog.client";
import { moveRoadmapCardAction, setRoadmapCardHiddenAction } from "./roadmap.server";

const COLUMN_DOT: Record<RoadmapAdminStatus, string> = {
  waiting: "bg-accent",
  planned: "bg-primary/40",
  in_progress: "bg-primary",
  launched: "bg-success",
};

/** The filters live in the URL: `q`, `category`, `source` (seller | team) and `hidden=show`. */
export function RoadmapAdmin({ cards, publicUrl }: { cards: AdminRoadmapCard[]; publicUrl: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const [items, setItems] = useState(cards);
  const [loaded, setLoaded] = useState(cards);
  const [editing, setEditing] = useState<AdminRoadmapCard | "new" | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<RoadmapAdminStatus | null>(null);
  const [, startTransition] = useTransition();

  // The server list is the truth: take it again after every refresh.
  if (loaded !== cards) {
    setLoaded(cards);
    setItems(cards);
  }

  const query = params.get("q") ?? "";
  const category = params.get("category");
  const source = params.get("source");
  const showHidden = params.get("hidden") === "show";

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter(
        (c) =>
          (showHidden || !c.hiddenAt) &&
          (!category || c.category === category) &&
          (source === "seller" ? c.sellerId != null : source === "team" ? c.sellerId == null : true) &&
          (!q ||
            [c.title, c.titleEn, c.description, c.descriptionEn, c.roadmapRef, c.storeName, c.sellerName]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(q)),
      )
      .sort((a, b) => b.votes - a.votes || b.createdAt.localeCompare(a.createdAt));
  }, [items, query, category, source, showHidden]);

  const hiddenCount = items.filter((c) => c.hiddenAt).length;

  const move = (card: AdminRoadmapCard, status: RoadmapAdminStatus) => {
    if (card.status === status) return;
    const previous = card.status;
    setItems((list) => list.map((c) => (c.id === card.id ? { ...c, status } : c)));
    startTransition(async () => {
      const result = await moveRoadmapCardAction({ id: card.id, status });
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        setItems((list) => list.map((c) => (c.id === card.id ? { ...c, status: previous } : c)));
        toast.error(result.error);
      }
    });
  };

  const toggleHidden = (card: AdminRoadmapCard) =>
    startTransition(async () => {
      const result = await setRoadmapCardHiddenAction({ id: card.id, hidden: !card.hiddenAt });
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });

  return (
    <div className="space-y-4">
      <FilterBar
        search={{ param: "q", placeholder: "Title, store or F-id" }}
        filters={[
          {
            id: "category",
            title: "Category",
            type: "select",
            options: ROADMAP_ADMIN_CATEGORIES.map((value) => ({ value, label: ROADMAP_CATEGORY_LABELS[value] })),
          },
          {
            id: "source",
            title: "From",
            type: "select",
            allLabel: "Everyone",
            options: [
              { value: "seller", label: "Seller ideas" },
              { value: "team", label: "Team cards" },
            ],
          },
          {
            id: "hidden",
            title: "Hidden cards",
            type: "select",
            allLabel: "Left out",
            options: [{ value: "show", label: `Shown (${number(hiddenCount)})` }],
          },
        ]}
        actions={
          <>
            {publicUrl && (
              <Button asChild variant="outline" size="sm">
                <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden /> Public page
                </a>
              </Button>
            )}
            <Button size="sm" onClick={() => setEditing("new")}>
              <Plus aria-hidden /> New card
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ROADMAP_ADMIN_STATUSES.map((status) => {
          const column = visible.filter((c) => c.status === status);
          return (
            <section
              key={status}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                setOverColumn(status);
              }}
              onDragLeave={() => setOverColumn((s) => (s === status ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                const card = items.find((c) => c.id === dragId);
                setDragId(null);
                setOverColumn(null);
                if (card) move(card, status);
              }}
              className={cn(
                "flex min-h-40 min-w-0 flex-col rounded-[14px] border bg-muted/40 p-3 transition-colors",
                overColumn === status && "border-primary bg-primary-soft",
              )}
            >
              <header className="mb-3 flex items-center gap-2">
                <span className={cn("size-2.5 rounded-full", COLUMN_DOT[status])} />
                <h2 className="text-sm font-semibold">{ROADMAP_STATUS_LABELS[status]}</h2>
                <Pill className="ml-auto tabular-nums">{number(column.length)}</Pill>
              </header>
              <div className="flex flex-col gap-2">
                {column.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">No cards</p>}
                {column.map((card) => (
                  <article
                    key={card.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      setDragId(card.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverColumn(null);
                    }}
                    className={cn(
                      "cursor-grab rounded-lg border bg-card p-3 shadow-xs active:cursor-grabbing",
                      card.hiddenAt && "opacity-60",
                      dragId === card.id && "opacity-40",
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(card)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p dir="rtl" className="text-right text-sm font-semibold leading-snug">
                          {card.title}
                        </p>
                        {card.titleEn && <p className="mt-0.5 text-xs text-muted-foreground">{card.titleEn}</p>}
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="-mr-1 -mt-1 size-7 shrink-0" aria-label="Card actions">
                            <EllipsisVertical className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setEditing(card)}>Edit</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuLabel className="text-xs text-muted-foreground">Move to</DropdownMenuLabel>
                          {ROADMAP_ADMIN_STATUSES.filter((s) => s !== card.status).map((s) => (
                            <DropdownMenuItem key={s} onSelect={() => move(card, s)}>
                              {ROADMAP_STATUS_LABELS[s]}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => toggleHidden(card)}>
                            {card.hiddenAt ? "Show on the roadmap" : "Hide from the roadmap"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <Pill>{ROADMAP_CATEGORY_LABELS[card.category]}</Pill>
                      {card.roadmapRef && (
                        <Pill className="max-w-full truncate font-mono">{card.roadmapRef}</Pill>
                      )}
                      {card.hiddenAt && (
                        <Pill tone="warning">Hidden</Pill>
                      )}
                      <span className="ml-auto inline-flex items-center gap-1 tabular-nums">
                        <ThumbsUp className="size-3" /> {number(card.votes)}
                      </span>
                    </div>
                    <p className="mt-2 flex gap-1 text-xs text-muted-foreground">
                      {card.sellerId ? (
                        <NameLink href={sellerHref(card.sellerId)} name={card.storeName || card.sellerName || "Seller"} className="min-w-0" />
                      ) : (
                        <span>Tallaby team</span>
                      )}
                      <span className="shrink-0">
                        ·{" "}
                        {card.status === "launched" && card.launchedAt ? `Launched ${date(`${card.launchedAt}T12:00:00Z`)}` : date(card.createdAt)}
                      </span>
                    </p>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <RoadmapCardDialog
        card={editing === "new" ? null : editing}
        open={editing != null}
        onOpenChange={(open) => !open && setEditing(null)}
        onSaved={() => {
          setEditing(null);
          router.refresh();
        }}
      />
    </div>
  );
}
