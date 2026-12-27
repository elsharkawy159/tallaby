/** A form with what sellers will see beside it, or under it on small screens. */
export function WithPreview({ title, preview, children }: { title: string; preview: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_300px] items-start gap-(--s-gap-page) max-[1020px]:grid-cols-1">
      <div className="flex min-w-0 flex-col gap-(--s-gap-page)">{children}</div>
      <aside className="flex min-w-0 flex-col gap-2 max-[1020px]:max-w-[360px] min-[1021px]:sticky min-[1021px]:top-4">
        <h2 className="text-[13px] font-bold text-(--s-subtle)">{title}</h2>
        {preview}
      </aside>
    </div>
  );
}
