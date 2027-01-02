/** The step's heading and one line about it. */
export function StepHead({ title, description }: { title: React.ReactNode; description?: React.ReactNode }) {
  return (
    <header className="mx-auto flex max-w-[560px] flex-col items-center gap-1.5 pt-3 text-center">
      <h1 className="text-[clamp(22px,3.4vw,30px)] leading-[1.45] font-bold text-balance text-(--s-ink)">{title}</h1>
      {description && <p className="text-[14px] leading-[1.8] text-pretty text-(--s-muted)">{description}</p>}
    </header>
  );
}
