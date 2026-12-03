import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "docs.notFound" });
  return { title: t("title") };
}

// An unknown docs address, or a page that isn't live: the docs' own 404.
export default function DocsCatchAllNotFound() {
  notFound();
}
