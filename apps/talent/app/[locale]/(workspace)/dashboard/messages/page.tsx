import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MessagesSquare } from "lucide-react";
import { EmptyState } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("chat");
  return { title: t("title") };
}

/** Beside the list on a wide screen, while no conversation is open. */
export default async function MessagesPage() {
  const t = await getTranslations("chat");
  return (
    <div className="grid h-full place-items-center">
      <EmptyState icon={MessagesSquare} title={t("pickTitle")} description={t("pickBody")} />
    </div>
  );
}
