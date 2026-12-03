import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "themes.notFound" });
  return { title: t("title") };
}

// An unknown address on the themes host: the theme store's own 404.
export default function ThemesCatchAllNotFound() {
  notFound();
}
