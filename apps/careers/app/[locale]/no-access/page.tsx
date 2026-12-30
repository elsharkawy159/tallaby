import type { Metadata } from "next";
import { UserX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SingleFrame } from "@/components/shell/single-frame";
import { Button, Card, EmptyState } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("noAccess");
  return { title: t("title") };
}

/** Signed in to Tallaby, but not on the hiring team. */
export default async function NoAccessPage() {
  const t = await getTranslations("noAccess");
  return (
    <SingleFrame>
      <Card>
        <EmptyState
          icon={UserX}
          title={t("title")}
          description={t("body")}
          action={
            <Button asChild variant="solid">
              <Link href="/jobs">{t("jobs")}</Link>
            </Button>
          }
        />
      </Card>
    </SingleFrame>
  );
}
