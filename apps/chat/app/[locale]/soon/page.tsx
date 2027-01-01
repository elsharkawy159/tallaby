import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, EmptyState } from "@/components/ui";

/** All there is while the switch is off. */
export default async function SoonPage() {
  const t = await getTranslations("soon");
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <Card className="w-full max-w-[460px]">
        <EmptyState icon={MessageCircle} title={t("title")} description={t("body")} />
      </Card>
    </main>
  );
}
