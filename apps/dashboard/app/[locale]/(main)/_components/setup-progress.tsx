/**
 * How far the required setup steps are, as a bar with no count (owner,
 * 2026-12-26): six steps show and only the required ones move it, so "0/4"
 * read as a mistake. Screen readers get the same share, in percent.
 */
export function SetupProgress({ done, total, label }: { done: number; total: number; label: string }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-white/12">
      {/* A little of it always shows, so an empty bar still reads as progress. */}
      <div className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.max(percent, 3)}%` }} />
    </div>
  );
}
