import type { LucideIcon } from "lucide-react";
import { IconTile, type Tone } from "@/components/ui";

/** The text links on the sign-in pages. 40px tall, so they are easy to tap. */
export const AUTH_LINK = "inline-flex min-h-10 items-center font-semibold text-(--s-link) hover:underline";

export function AuthHeading({ icon, tone, title, subtitle }: { icon?: LucideIcon; tone?: Tone; title: string; subtitle: React.ReactNode }) {
  return (
    <div>
      {icon && <IconTile icon={icon} tone={tone} className="mb-3 size-12 rounded-2xl [&_svg]:size-6" />}
      <h1 className="text-[clamp(24px,3.2vw,30px)] leading-[1.35] font-bold text-(--s-ink)">{title}</h1>
      <p className="mt-1 text-sm leading-[1.7] text-pretty text-(--s-muted)">{subtitle}</p>
    </div>
  );
}
