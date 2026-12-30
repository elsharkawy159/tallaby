"use client";

import { useState, useTransition } from "react";
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { END_STAGES, say } from "@workspace/lib/careers";
import type { ApplicationRow, StageInfo } from "@workspace/lib/careers/server";
import { moveApplications } from "@/actions/applications";
import { MatchCount } from "@/components/team/matches";
import { useTeamToast } from "@/components/team/team-error.client";
import { SelectInput } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import type { Person } from "@/lib/team/people.server";

/** What a card shows. The rest of a row (contacts, answers) never leaves the server for this page. */
export type CardRow = Pick<ApplicationRow, "id" | "name" | "stage" | "stageEnteredAt" | "matches" | "score" | "recruiter">;
type BoardColumn = { stage: StageInfo; total: number; rows: CardRow[] };

export function JobPicker({ jobs, value }: { jobs: Person[]; value: string }) {
  const t = useTranslations("team.board");
  const router = useRouter();
  return (
    <div className="w-[240px] max-[600px]:w-full">
      <SelectInput aria-label={t("job")} value={value} onChange={(event) => router.push(`/team/board?job=${event.target.value}`)}>
        {jobs.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </SelectInput>
    </div>
  );
}

/** Drag a card with the mouse, or use the list on it (keyboard and phone). */
export function Board({ jobId, columns, mayMove }: { jobId: string; columns: BoardColumn[]; mayMove: boolean }) {
  const t = useTranslations("team.board");
  const locale = useLocale();
  const router = useRouter();
  const answer = useTeamToast();
  const [pending, start] = useTransition();
  /** Where a card was just put, shown at once until the server's list has it. */
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [dragging, setDragging] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const cards = columns.flatMap(({ rows }) => rows);

  const move = (id: string, stageId: string) => {
    const row = cards.find((card) => card.id === id);
    if (!row || (moved[id] ?? row.stage.id) === stageId) return;
    setMoved((before) => ({ ...before, [id]: stageId }));
    start(async () => {
      const result = await moveApplications([id], stageId).catch(() => ({ ok: false, error: "generic" }) as const);
      const stage = columns.find((column) => column.stage.id === stageId)!.stage;
      if (answer(result, t("moved", { name: row.name, stage: say(stage.name, locale) }))) router.refresh();
      else setMoved(({ [id]: _, ...others }) => others);
    });
  };
  const stageOf = (row: CardRow) => moved[row.id] ?? row.stage.id;
  const stages = columns.map(({ stage }) => stage);

  return (
    <DndContext
      id="board"
      sensors={sensors}
      onDragStart={({ active }) => setDragging(String(active.id))}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ active, over }) => {
        setDragging(null);
        if (over) move(String(active.id), String(over.id));
      }}
    >
      <div aria-busy={pending} className="flex gap-3 overflow-x-auto pb-3">
        {columns.map(({ stage, total, rows }) => {
          const left = rows.filter((row) => stageOf(row) !== stage.id).length;
          const here = cards.filter((row) => stageOf(row) === stage.id);
          const count = total - left + here.filter((row) => row.stage.id !== stage.id).length;
          return (
            <Lane key={stage.id} id={stage.id} name={say(stage.name, locale)} count={count} ended={END_STAGES.includes(stage.kind)}>
              {here.map((row) => (
                <BoardCard key={row.id} row={row} stageId={stage.id} stages={stages} mayMove={mayMove} hidden={dragging === row.id} onMove={(to) => move(row.id, to)} href={`/team/applications/${row.id}?job=${jobId}&stage=${row.stage.id}`} />
              ))}
              {count === 0 && <p className="px-2 py-6 text-center text-xs text-(--s-subtle)">{t("empty")}</p>}
              {count > here.length && (
                <Link href={`/team/applications?job=${jobId}&stage=${stage.id}`} className="inline-flex min-h-10 items-center justify-center text-[13px] font-semibold text-(--s-link) hover:underline">
                  {t("all", { count })}
                </Link>
              )}
            </Lane>
          );
        })}
      </div>
      <DragOverlay>
        {dragging && <div className="rounded-(--s-r-field) border border-(--s-primary) bg-(--s-surface) p-3 text-sm font-bold text-(--s-ink) shadow-(--s-shadow-menu)">{cards.find(({ id }) => id === dragging)?.name}</div>}
      </DragOverlay>
    </DndContext>
  );
}

function Lane({ id, name, count, ended, children }: { id: string; name: string; count: number; ended: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} aria-label={name} className={cn("flex w-[268px] shrink-0 flex-col gap-2 rounded-(--s-r-card) border border-(--s-line) bg-(--s-glass) p-2.5", ended && "opacity-85", isOver && "border-(--s-primary) bg-primary-soft")}>
      <h2 className="flex items-center justify-between gap-2 px-1.5 text-[13px] font-bold text-(--s-ink)">
        <bdi>{name}</bdi>
        <span className="rounded-full bg-(--s-fill) px-2 text-xs leading-5 text-(--s-muted)">{count}</span>
      </h2>
      {children}
    </section>
  );
}

function BoardCard({ row, stageId, stages, mayMove, hidden, onMove, href }: { row: CardRow; stageId: string; stages: StageInfo[]; mayMove: boolean; hidden: boolean; onMove: (stageId: string) => void; href: string }) {
  const t = useTranslations("team.board");
  const locale = useLocale();
  // The keyboard uses the list on the card, so the card itself takes no focus.
  const { setNodeRef, listeners } = useDraggable({ id: row.id, disabled: !mayMove });
  return (
    <article ref={setNodeRef} {...listeners} className={cn("flex flex-col gap-1.5 rounded-(--s-r-field) border border-(--s-field) bg-(--s-surface) p-3", mayMove && "min-[1021px]:cursor-grab", hidden && "opacity-40")}>
      <Link href={href} draggable={false} className="text-sm font-bold text-(--s-ink) hover:underline">
        <bdi className="[overflow-wrap:anywhere]">{row.name}</bdi>
      </Link>
      <p className="flex flex-wrap gap-x-2.5 text-xs text-(--s-subtle)">
        <span>{t("since", { date: formatDate(row.stageEnteredAt, locale) })}</span>
        {row.matches.length > 0 && <MatchCount matches={row.matches} />}
        {row.score !== null && <b>{t("score", { score: formatNumber(row.score, locale, { maximumFractionDigits: 0 }) })}</b>}
      </p>
      {row.recruiter && <bdi className="text-xs text-(--s-muted)">{row.recruiter}</bdi>}
      {mayMove && (
        <div onPointerDown={(event) => event.stopPropagation()}>
          <SelectInput aria-label={t("stageOf", { name: row.name })} value={stageId} onChange={(event) => onMove(event.target.value)} className="h-10 text-[13px]">
            {stages.map(({ id, name }) => (
              <option key={id} value={id}>
                {say(name, locale)}
              </option>
            ))}
          </SelectInput>
        </div>
      )}
    </article>
  );
}
