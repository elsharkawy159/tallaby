import { LogOut } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { signOut } from "@/actions/auth";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch } from "@/components/shell/switches.client";
import { Button } from "@/components/ui";

export default async function SetupLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <div className="min-h-dvh [background:var(--s-wash),var(--background)]">
      <header className="mx-auto flex h-[64px] w-full max-w-[1080px] items-center gap-1 px-4">
        <Logo alt={t("brand")} />
        <div className="ms-auto flex items-center gap-1">
          <LanguageSwitch />
          <form action={signOut}>
            <Button type="submit" variant="mini" size="sm">
              <LogOut aria-hidden className="rtl:-scale-x-100" />
              <span className="max-[420px]:sr-only">{t("signOut")}</span>
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-5 px-4 pt-3 pb-12">{children}</main>
    </div>
  );
}
