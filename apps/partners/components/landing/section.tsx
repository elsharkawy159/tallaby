import { cn } from "@workspace/ui/lib/utils";

export const LANDING_WIDTH = "mx-auto w-full max-w-[1120px] px-[clamp(18px,4vw,40px)]";

/** One part of the landing page: its heading, one line about it, and its content. */
export function LandingSection({ id, title, lead, className, children }: { id: string; title: string; lead?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("scroll-mt-6 py-[clamp(52px,8vw,96px)]", className)}>
      <div className={LANDING_WIDTH}>
        <LandingHeading id={`${id}-title`} title={title} lead={lead} />
        <div className="mt-[clamp(26px,4vw,44px)]">{children}</div>
      </div>
    </section>
  );
}

export function LandingHeading({ id, title, lead }: { id: string; title: string; lead?: string }) {
  return (
    <div className="max-w-[620px]">
      <h2 id={id} className="text-[clamp(24px,3.4vw,36px)] leading-[1.4] font-bold text-balance text-(--s-ink)">
        {title}
      </h2>
      {lead && <p className="mt-3 text-[16px] leading-[1.9] text-pretty text-(--s-muted)">{lead}</p>}
    </div>
  );
}
