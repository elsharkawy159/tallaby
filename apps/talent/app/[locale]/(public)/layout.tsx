import { SiteFooter, SiteHeader, WRAP } from "@/components/shell/site-chrome";
import { cn } from "@workspace/ui/lib/utils";

/** The pages anyone can browse, signed in or not (ROADMAP.md F-189). */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)]">
      <SiteHeader browse />
      <main className={cn(WRAP, "flex flex-1 flex-col gap-6 pt-6 pb-16 max-[600px]:gap-5 max-[600px]:pt-4 max-[600px]:pb-12")}>{children}</main>
      <SiteFooter />
    </div>
  );
}
