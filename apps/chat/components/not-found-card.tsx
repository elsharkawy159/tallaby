import { Compass } from "lucide-react";
import { Button, Card, EmptyState } from "@/components/ui";
import ar from "@/messages/site/ar.json";
import en from "@/messages/site/en.json";

export const NOT_FOUND_TITLE = `${ar.errorPages.notFoundTitle} · ${en.errorPages.notFoundTitle}`;

/**
 * An address that matches no page, in both languages as it may have none. A page that turns
 * somebody away with `notFound()` shows the same, so the two can't be told apart.
 */
export function NotFoundCard() {
  return (
    <main lang="ar" dir="rtl" className="grid min-h-dvh place-items-center p-4">
      <Card className="w-full max-w-[460px]">
        <EmptyState icon={Compass} title={ar.errorPages.notFoundTitle} description={ar.errorPages.notFoundBody} />
        <div lang="en" dir="ltr" className="border-t border-(--s-line)">
          <EmptyState
            icon={Compass}
            title={en.errorPages.notFoundTitle}
            description={en.errorPages.notFoundBody}
            action={
              <Button asChild variant="solid">
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- outside [locale], so there is no router language here */}
                <a href="/">
                  {ar.common.home} · {en.common.home}
                </a>
              </Button>
            }
          />
        </div>
      </Card>
    </main>
  );
}
