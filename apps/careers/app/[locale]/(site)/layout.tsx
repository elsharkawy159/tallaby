import { cn } from "@workspace/ui/lib/utils";
import { SiteFooter, SiteHeader, WRAP } from "@/components/site/site-chrome";

/** The pages anyone can open. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)]">
      <SiteHeader />
      <main id="content" tabIndex={-1} className={cn(WRAP, "flex flex-1 flex-col gap-6 pt-6 pb-16 outline-none max-[600px]:gap-5 max-[600px]:pt-4 max-[600px]:pb-12")}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
