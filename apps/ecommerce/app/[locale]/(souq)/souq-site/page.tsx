import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("souq");
  return { title: t("brand"), robots: { index: false, follow: false } };
}

export default async function SouqHomePage() {
  const t = await getTranslations("souq");
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-4xl font-bold">{t("brand")}</h1>
      <p className="text-muted-foreground">{t("comingSoon")}</p>
    </main>
  );
}
