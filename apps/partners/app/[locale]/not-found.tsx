import { Compass } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button, Card, EmptyState } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const [t, tCommon] = await Promise.all([getTranslations("errorPages"), getTranslations("common")]);
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <Card className="w-full max-w-[460px]">
        <EmptyState
          icon={Compass}
          title={t("notFoundTitle")}
          description={t("notFoundBody")}
          action={
            <Button asChild variant="solid">
              <Link href="/">{tCommon("home")}</Link>
            </Button>
          }
        />
      </Card>
    </main>
  );
}
