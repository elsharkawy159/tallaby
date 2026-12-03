import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "apps.notFound" });
  return { title: t("title") };
}

// An unknown address on the apps host: the app store's own 404.
export default function AppsCatchAllNotFound() {
  notFound();
}
