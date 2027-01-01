import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/shell/logo";
import { SignOutButton } from "@/components/shell/sign-out.client";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";

/** One thing to do, before or outside the workspace: no menu, everything in the middle. `signedOut` for a page that opens without a session, `wide` for one that also has a table. */
export async function SingleFrame({ signedOut = false, wide = false, children }: { signedOut?: boolean; wide?: boolean; children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <main className="group/frame flex min-h-dvh flex-col [background:var(--s-wash),var(--background)] px-4 py-5">
      <div className={`mx-auto flex w-full ${wide ? "max-w-[1240px]" : "max-w-[1100px]"} items-center justify-between gap-2 group-has-data-print/frame:print:hidden`}>
        <Logo alt={t("brand")} />
        <div className="flex items-center">
          <LanguageSwitch />
          <ThemeSwitch />
          {!signedOut && <SignOutButton className="h-10 rounded-[11px] px-2.5 text-(--s-muted) hover:bg-(--s-hover) hover:text-(--s-ink) max-[600px]:[&_span]:sr-only" />}
        </div>
      </div>
      <div className={`mx-auto flex w-full ${wide ? "max-w-[1240px]" : "max-w-[520px]"} flex-1 flex-col justify-center gap-5 py-8`}>{children}</div>
    </main>
  );
}
