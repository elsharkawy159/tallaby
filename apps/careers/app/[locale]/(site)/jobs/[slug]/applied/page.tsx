import type { Metadata } from "next";
import { CircleCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button, Card, EmptyState } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("applied");
  return { title: t("title") };
}

/** The same words for everyone: it doesn't know who applied. */
export default async function AppliedPage() {
  const t = await getTranslations("applied");
  return (
    <Card className="mx-auto mt-[4vh] w-full max-w-[560px]">
      <EmptyState
        icon={CircleCheck}
        title={<h1 className="text-xl">{t("title")}</h1>}
        description={t("body")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="solid">
              <Link href="/jobs">{t("jobs")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/my-applications">{t("mine")}</Link>
            </Button>
          </div>
        }
      />
    </Card>
  );
}
