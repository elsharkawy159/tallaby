import { Banknote, MessageCircle, Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch, ThemeSwitch } from "@/components/shell/switches.client";

const POINTS = [
  { key: "browse", icon: Search },
  { key: "direct", icon: MessageCircle },
  { key: "free", icon: Banknote },
] as const;

/** Split screen: the form, then three true lines about Tallaby (hidden at 980px and below). */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const [t, tCommon] = await Promise.all([getTranslations("auth.panel"), getTranslations("common")]);
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)_minmax(0,1fr)] bg-(--tallaby-teal-900) p-1 max-[980px]:grid-cols-1 dark:bg-(--s-frame)">
      <main className="flex min-w-0 flex-col rounded-3xl [background:var(--s-wash),var(--background)] px-[clamp(18px,5vw,64px)] py-5">
        <div className="flex items-center justify-between gap-2">
          <Logo alt={tCommon("brand")} />
          <div className="flex items-center">
            <LanguageSwitch />
            <ThemeSwitch />
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center gap-5 py-8">{children}</div>
      </main>
      <aside className="flex flex-col justify-center gap-8 px-[clamp(28px,4vw,72px)] py-12 text-white max-[980px]:hidden">
        <h2 className="max-w-[460px] text-[clamp(26px,3vw,38px)] leading-[1.4] font-bold text-balance">{t("title")}</h2>
        <ul className="flex max-w-[460px] flex-col gap-5">
          {POINTS.map(({ key, icon: Icon }) => (
            <li key={key} className="flex items-start gap-3.5 text-[15px] leading-[1.7] text-white/85">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
                <Icon aria-hidden className="size-5" />
              </span>
              <span className="pt-1.5">{t(key)}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
