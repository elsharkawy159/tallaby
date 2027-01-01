"use client";

import { useEffect, useId, useReducer, useRef, useState, useTransition } from "react";
import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection, type Modifier } from "@dnd-kit/core";
import { ChevronDown, GripVertical, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { HAND_STATUSES, LEAD_STATUSES, type LeadStatus } from "@workspace/lib/sales/leads";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { boardAgain, moreCards, moveLead } from "@/actions/leads";
import { Button, Note, SelectInput } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { formatNumber } from "@/lib/i18n/format.lib";
import { boardState, CHIP, chipPlace, isHandStatus, mayMove, nextStatus, reduceBoard, sizesOf, type BoardData, type LeadCard } from "./board.lib";
import { EdgeScroll } from "./edge-scroll.client";
import { FollowUp, LeadName, LeadStatusBadge, LeadStore, nameOf } from "./lead-parts";
import { useRefusal } from "./use-lead-error.client";
import { useUnsureCards } from "./use-unsure-cards.client";

/** The part of a card that gets the focus back once it is in another column. */
type Part = "hold" | "menu" | "link";
type Props = {
  data: BoardData;
  /** The address of the page, for the next cards of a column. */
  filters: Record<string, string | undefined>;
  today: string;
  withOwner: boolean;
  /** The column a phone shows first. */
  first: LeadStatus;
};

/** The leads by status. A card moves with the mouse, by touch, with the arrow keys from its handle, or from its menu; on a phone one column shows at a time. */
export function Board({ data, filters, today, withOwner, first }: Props) {
  const t = useTranslations("team.leads.board");
  const tLeads = useTranslations("team.leads");
  const tStatuses = useTranslations("team.leads.statuses");
  const locale = useLocale();
  const router = useRouter();
  const refusal = useRefusal();
  const id = useId();
  const [state, dispatch] = useReducer(reduceBoard, data, boardState);
  const { board, moving } = state;
  const [, start] = useTransition();
  const [picked, setPicked] = useState(first);
  const [dragged, setDragged] = useState<{ card: LeadCard; onPhone: boolean } | null>(null);
  /** A card held with the keyboard, and the status it would go to. */
  const [held, setHeld] = useState<{ card: LeadCard; to: LeadStatus } | null>(null);
  const [said, setSaid] = useState("");
  // The page came again and the held card isn't where it was: its handle is gone, and with it the keys that would let go.
  if (held && !board[held.card.status].cards.some(({ id }) => id === held.card.id)) {
    setHeld(null);
    setSaid("");
  }
  const [loading, setLoading] = useState<LeadStatus | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const focus = useRef<{ id: string; part: Part; column?: LeadStatus } | null>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }));

  const called = (card: LeadCard) => nameOf(card) ?? tLeads(card.forgotten ? "forgotten" : "noName");

  // A card that changed columns is a new element: whoever moved it with the keyboard or its menu stays on it.
  useEffect(() => {
    const wanted = focus.current;
    if (!wanted) return;
    if (document.activeElement && document.activeElement !== document.body) {
      if (!Object.keys(moving).length) focus.current = null;
      return;
    }
    const part = root.current?.querySelector<HTMLElement>(`[data-lead="${wanted.id}"] [data-part="${wanted.part}"]`);
    // It may not be among the cards any more, and on a phone in a column that isn't shown.
    const near = [part, root.current?.querySelector<HTMLElement>(`[data-column="${wanted.column}"] [data-more]`), root.current?.querySelector("select")];
    near.find((element) => element?.offsetParent)?.focus();
  }, [board, moving]);

  // The page came again with the first cards of each column. Where more were shown they are read
  // again with everything else, in one answer, so nothing of before is kept and no place is lost.
  const latest = useRef(data);
  useEffect(() => {
    if (latest.current === data) return;
    latest.current = data;
    const show = (now: BoardData) => {
      const at = document.activeElement?.closest<HTMLElement>("[data-part]");
      const lead = at?.closest<HTMLElement>("[data-lead]")?.dataset.lead;
      if (at && lead && root.current?.contains(at)) focus.current = { id: lead, part: at.dataset.part as Part, column: at.closest<HTMLElement>("[data-column]")?.dataset.column as LeadStatus };
      dispatch({ type: "fresh", data: now });
    };
    const sizes = sizesOf(board, data, loading);
    if (!sizes) return show(data);
    start(async () => {
      const answer = await boardAgain({ sizes, filters }).catch(() => null);
      // A newer page is asking already. Without an answer the first cards are shown, and "Show more" is back.
      if (latest.current === data) show(answer?.error === null ? answer.board : data);
    });
  });

  const unsure = useUnsureCards({
    onRefused: (error) => toast.error(refusal(error)),
    onFound: (leadId, now) => {
      const before = LEAD_STATUSES.flatMap((status) => board[status].cards).find((card) => card.id === leadId);
      dispatch({ type: "refused", id: leadId, now });
      if (now) toast.info(t("found", { name: called(now), status: tStatuses(now.status) }));
      else if (before) toast.info(t("gone", { name: called(before) }));
    },
  });

  const move = (card: LeadCard, to: LeadStatus) => {
    if (to === card.status || moving[card.id]) return;
    if (!isHandStatus(to)) return void toast.error(t("system"));
    dispatch({ type: "move", id: card.id, to });
    unsure.forget(card.id);
    start(async () => {
      const answer = await moveLead({ leadId: card.id, from: card.status, status: to }).catch(() => null);
      if (answer?.error === null) {
        dispatch({ type: "saved", id: card.id });
        toast.success(t("moved", { name: called(card), status: tStatuses(to) }));
        return;
      }
      const now = answer && "card" in answer ? answer.card : undefined;
      dispatch({ type: "refused", id: card.id, now });
      if (!answer || answer.error === "generic") unsure.add(card.id);
      const other = answer?.leadId;
      toast.error(answer ? refusal(answer.error) : t("offline"), other ? { action: { label: tLeads("errors.openOther"), onClick: () => router.push(`/team/leads/${other}`) } } : undefined);
    });
  };

  const more = (status: LeadStatus) => {
    if (loading) return;
    setLoading(status);
    start(async () => {
      const seen = [...board[status].cards.map((card) => card.id), ...Object.keys(moving)];
      const answer = await moreCards({ status, seen, filters }).catch(() => ({ error: "generic" }) as const);
      setLoading(null);
      if (answer.error !== null) return void toast.error(refusal(answer.error));
      if (answer.cards[0]) focus.current = { id: answer.cards[0].id, part: "link" };
      dispatch({ type: "more", status, column: { cards: answer.cards, total: answer.total } });
    });
  };

  const hold = (card: LeadCard) => ({
    isHeld: held?.card.id === card.id,
    onBlur: () => {
      if (held?.card.id !== card.id) return;
      setHeld(null);
      setSaid(t("cancelled", { name: called(card), status: tStatuses(card.status) }));
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      const grab = event.key === " " || event.key === "Enter";
      if (held?.card.id !== card.id) {
        if (!grab) return;
        event.preventDefault();
        if (moving[card.id]) return;
        setHeld({ card, to: card.status });
        setSaid(t("held", { name: called(card), status: tStatuses(card.status) }));
        return;
      }
      if (event.key === "Tab") return;
      event.preventDefault();
      if (grab) {
        setHeld(null);
        if (held.to === card.status) return setSaid(t("cancelled", { name: called(card), status: tStatuses(card.status) }));
        setSaid("");
        focus.current = { id: card.id, part: "hold", column: held.to };
        move(card, held.to);
      } else if (event.key === "Escape") {
        setHeld(null);
        setSaid(t("cancelled", { name: called(card), status: tStatuses(card.status) }));
      } else {
        const to = nextStatus(held.to, event.key, locale === "ar");
        if (!to) return;
        setHeld({ card, to });
        setSaid(t("over", { status: tStatuses(to) }));
        root.current?.querySelector(`[data-column="${to}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    },
  });
  const onMenu = (card: LeadCard, to: LeadStatus) => {
    focus.current = { id: card.id, part: "menu", column: to };
    move(card, to);
  };

  const count = (value: number) => formatNumber(value, locale);
  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={under}
      // Sideways it is done below: dnd-kit reads the edges of a board that runs from right to left wrongly.
      autoScroll={{ canScroll: (element) => element !== scroller.current }}
      accessibility={{ announcements: SILENT, screenReaderInstructions: { draggable: "" } }}
      onDragStart={({ active }) => setDragged({ card: active.data.current!.card as LeadCard, onPhone: matchMedia("(max-width: 720px)").matches })}
      onDragCancel={() => setDragged(null)}
      onDragEnd={({ active, over }) => {
        setDragged(null);
        const to = over?.data.current?.status as LeadStatus | undefined;
        if (to) move(active.data.current!.card as LeadCard, to);
      }}
    >
      <div ref={root} className="flex flex-col gap-3 pb-(--s-pad-card) max-[600px]:pb-3">
        <Note className="mx-(--s-pad-card) max-[600px]:mx-3">{t("note")}</Note>
        <p id={`${id}-help`} hidden>
          {t("help")}
        </p>
        <p role="status" className="sr-only">
          {said}
        </p>
        <div className="px-3 min-[721px]:hidden">
          <SelectInput aria-label={t("pick")} value={picked} onChange={(event) => setPicked(event.target.value as LeadStatus)}>
            {LEAD_STATUSES.map((status) => (
              <option key={status} value={status}>
                {tLeads("filters.option", { name: tStatuses(status), count: count(board[status].total) })}
              </option>
            ))}
          </SelectInput>
        </div>
        <EdgeScroll scroller={scroller} active={dragged !== null} />
        <div ref={scroller} data-board className="flex gap-3 px-(--s-pad-card) pb-1 max-[720px]:px-3 min-[721px]:overflow-x-auto">
          {LEAD_STATUSES.map((status) => {
            const { cards, total } = board[status];
            return (
              <Column key={status} status={status} total={count(total)} isPicked={status === picked} isTarget={held?.to === status} isOpen={dragged !== null || held !== null}>
                {cards.map((card) => (
                  <Card key={card.id} card={card} name={called(card)} today={today} withOwner={withOwner} isMoving={Boolean(moving[card.id])} helpId={`${id}-help`} hold={hold(card)} onMenu={(to) => onMenu(card, to)} />
                ))}
                {total === 0 && <li className="px-1 py-3 text-center text-xs text-(--s-subtle)">{t("empty")}</li>}
                {cards.length < total && (
                  <li className="flex flex-col items-center gap-1.5 py-1">
                    <span className="text-xs text-(--s-subtle)">{t("shown", { shown: count(cards.length), total: count(total) })}</span>
                    <Button variant="mini" size="sm" data-more aria-label={loading === status ? undefined : t("moreFor", { status: tStatuses(status) })} aria-disabled={loading !== null || undefined} aria-busy={loading === status} onClick={() => more(status)}>
                      {t(loading === status ? "loadingMore" : "more")}
                    </Button>
                  </li>
                )}
              </Column>
            );
          })}
        </div>
      </div>
      {(dragged || held) && <PhoneTargets target={held?.to} />}
      <DragOverlay dropAnimation={null} {...(dragged?.onPhone && { modifiers: OVER_FINGER, style: { width: CHIP.width, height: CHIP.height } })}>
        {dragged?.onPhone ? (
          <div data-chip className="flex h-full items-center rounded-full border border-(--s-primary) bg-(--s-surface) px-4 text-[13px] font-semibold text-(--s-ink) shadow-(--s-shadow-menu)">
            <bdi className="w-full truncate text-center">{called(dragged.card)}</bdi>
          </div>
        ) : (
          dragged && (
            <div className={cn(CARD, "rotate-1 shadow-(--s-shadow-menu)")}>
              <CardText card={dragged.card} today={today} withOwner={withOwner} />
            </div>
          )
        )}
      </DragOverlay>
    </DndContext>
  );
}

/** The result is said by its message, and the keyboard's steps by the board. */
const SILENT = { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined };
/** What the pointer is on. A phone's targets lie over the column. */
const under: CollisionDetection = (args) => {
  const all = pointerWithin(args);
  const phone = all.filter(({ id }) => String(id).startsWith(PHONE));
  return phone.length ? phone : all;
};
/** On a phone the held card is drawn by the finger, not where it was taken. */
const OVER_FINGER: Modifier[] = [
  ({ activatorEvent, draggingNodeRect, transform }) => {
    const from = activatorEvent && ("touches" in activatorEvent ? (activatorEvent as TouchEvent).touches[0] : (activatorEvent as MouseEvent));
    if (!from || !draggingNodeRect) return transform;
    const { x, y } = chipPlace({ x: from.clientX + transform.x, y: from.clientY + transform.y }, document.documentElement.clientWidth);
    return { ...transform, x: x - draggingNodeRect.left, y: y - draggingNodeRect.top };
  },
];
const PHONE = "phone:";
const CARD = "flex flex-col gap-2 rounded-(--s-r-field) border border-(--s-line) bg-(--s-surface) p-3 text-[13px] text-(--s-text)";

function Column({ status, total, isPicked, isTarget, isOpen, children }: { status: LeadStatus; total: string; isPicked: boolean; isTarget: boolean; /** A card is held somewhere. */ isOpen: boolean; children: React.ReactNode }) {
  const t = useTranslations("team.leads.board");
  const id = useId();
  const byHand = isHandStatus(status);
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { status } });
  return (
    <section
      ref={setNodeRef}
      data-column={status}
      aria-labelledby={id}
      className={cn(
        "flex w-[264px] shrink-0 flex-col rounded-2xl select-none border border-(--s-line-soft) bg-(--s-surface-2) transition-[border-color,opacity] duration-150 max-[720px]:w-full",
        !isPicked && "max-[720px]:hidden",
        (isOver || isTarget) && (byHand ? "border-(--s-primary) bg-primary-soft" : "border-destructive"),
        isOpen && !byHand && "opacity-60",
      )}
    >
      <div className="flex flex-col gap-1.5 px-3 pt-3 pb-2">
        <h2 id={id} className="flex items-center justify-between gap-2 text-[13px]">
          <LeadStatusBadge status={status} />
          <span className="text-xs font-semibold text-(--s-muted)">{total}</span>
        </h2>
        {!byHand && (
          <p className="flex items-start gap-1.5 text-xs leading-[1.6] text-(--s-subtle)">
            <Lock aria-hidden className="mt-[3px] size-3 shrink-0" />
            {t("system")}
          </p>
        )}
      </div>
      {/* Reached with Tab, so the keyboard can scroll it. */}
      <ul aria-labelledby={id} className="flex min-h-24 flex-col gap-2 overflow-x-hidden px-2 pt-0.5 pb-2 min-[721px]:max-h-[min(64vh,620px)] min-[721px]:overflow-y-auto">
        {children}
      </ul>
    </section>
  );
}

type Hold = { isHeld: boolean; onBlur: () => void; onKeyDown: (event: React.KeyboardEvent) => void };

function Card({ card, name, today, withOwner, isMoving, helpId, hold, onMenu }: { card: LeadCard; name: string; today: string; withOwner: boolean; isMoving: boolean; helpId: string; hold: Hold; onMenu: (to: LeadStatus) => void }) {
  const t = useTranslations("team.leads.board");
  const tStatuses = useTranslations("team.leads.statuses");
  const canMove = mayMove(card);
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: card.id, data: { card }, disabled: !canMove || isMoving });
  const chosen = useRef(false);
  const [isOpen, setOpen] = useState(false);
  return (
    <li
      ref={setNodeRef}
      data-lead={card.id}
      aria-busy={isMoving || undefined}
      {...listeners}
      className={cn(CARD, canMove && "cursor-grab touch-manipulation [-webkit-touch-callout:none]", isDragging && "opacity-40", isMoving && "opacity-60", hold.isHeld && "border-(--s-primary) shadow-[0_0_0_3px_var(--s-focus-soft)]")}
    >
      <CardText card={card} today={today} withOwner={withOwner} link />
      {canMove && (
        <div className="flex items-center justify-between gap-2">
          {/* A press on the menu is no drag. */}
          <div onMouseDown={(event) => event.stopPropagation()} onTouchStart={(event) => event.stopPropagation()}>
            <DropdownMenu open={isOpen} onOpenChange={setOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="mini" size="sm" data-part="menu" aria-label={`${t("move")}: ${name}`} aria-disabled={isMoving || undefined} className="h-9 text-xs">
                  {t("move")}
                  <ChevronDown aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="min-w-44 rounded-(--s-r-menu) border-(--s-line) bg-(--s-surface) p-1.5 shadow-(--s-shadow-menu)"
                onCloseAutoFocus={(event) => {
                  // The board puts it on the card where it is now.
                  if (chosen.current) event.preventDefault();
                  chosen.current = false;
                }}
              >
                {HAND_STATUSES.filter((status) => status !== card.status).map((status) => (
                  <DropdownMenuItem
                    key={status}
                    className="min-h-10 rounded-xl px-2.5 text-[13px] font-medium text-(--s-text) focus:bg-(--s-hover) focus:text-(--s-ink)"
                    onSelect={() => {
                      chosen.current = true;
                      onMenu(status);
                    }}
                  >
                    {tStatuses(status)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <button
            type="button"
            data-part="hold"
            aria-label={t("hold", { name })}
            aria-describedby={helpId}
            aria-pressed={hold.isHeld}
            aria-disabled={isMoving || undefined}
            onBlur={hold.onBlur}
            onKeyDown={hold.onKeyDown}
            // Firefox presses a button when space comes up, whatever became of it going down.
            onKeyUp={(event) => event.key === " " && event.preventDefault()}
            // Not from the keyboard: a screen reader, voice control, or a mouse that doesn't move.
            onClick={() => !isMoving && setOpen(true)}
            className="grid size-9 cursor-grab place-items-center rounded-lg text-(--s-subtle) hover:bg-(--s-hover) max-[720px]:sr-only max-[720px]:focus-visible:not-sr-only max-[720px]:focus-visible:grid"
          >
            <GripVertical aria-hidden className="size-4" />
          </button>
        </div>
      )}
    </li>
  );
}

function CardText({ card, today, withOwner, link }: { card: LeadCard; today: string; withOwner: boolean; link?: boolean }) {
  const t = useTranslations("team.leads");
  const { contactName, merchant, mine, owner } = card;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="font-semibold text-(--s-link)">
        {link ? (
          <Link data-part="link" draggable={false} href={`/team/leads/${card.id}`} className="inline-flex min-h-7 items-center text-(--s-link)">
            <LeadName lead={card} />
          </Link>
        ) : (
          <LeadName lead={card} />
        )}
      </span>
      {contactName && contactName !== nameOf(card) && <bdi className="block w-fit max-w-full text-xs text-(--s-subtle) [overflow-wrap:anywhere]">{contactName}</bdi>}
      {merchant && (
        <span className="text-xs text-(--s-subtle)">
          <LeadStore merchant={merchant} />
        </span>
      )}
      {card.nextFollowUp && (
        <span className="text-xs">
          <span className="text-(--s-subtle)">{t("columns.followUp")}:</span> <FollowUp lead={card} today={today} />
        </span>
      )}
      {withOwner && (
        <span className="text-xs">
          <span className="text-(--s-subtle)">{t("columns.owner")}:</span> {mine ? t("history.you") : owner ? <bdi>{owner}</bdi> : t("nobody")}
        </span>
      )}
    </div>
  );
}

/** Where a phone drops a card, since it shows one column at a time. */
function PhoneTargets({ target }: { target?: LeadStatus }) {
  const t = useTranslations("team.leads.board");
  return (
    <div data-targets className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 border-t border-(--s-line) bg-(--s-surface) p-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-(--s-shadow-menu) min-[721px]:hidden">
      <p className="text-center text-xs text-(--s-subtle)">{t("drop")}</p>
      <div className="grid grid-cols-2 gap-2">
        {HAND_STATUSES.map((status) => (
          <PhoneTarget key={status} status={status} isTarget={status === target} />
        ))}
      </div>
    </div>
  );
}

function PhoneTarget({ status, isTarget }: { status: LeadStatus; isTarget: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${PHONE}${status}`, data: { status } });
  return (
    <div ref={setNodeRef} className={cn("grid h-14 place-items-center rounded-(--s-r-field) border-[1.5px] border-dashed border-(--s-field) text-[13px] font-semibold text-(--s-text)", (isOver || isTarget) && "border-solid border-(--s-primary) bg-primary-soft text-primary-ink")}>
      {useTranslations("team.leads.statuses")(status)}
    </div>
  );
}
