import type { Metadata } from "next";
import { Compass } from "lucide-react";
import "@workspace/ui/globals.css";
import "./globals.css";
import { FONT_CLASS } from "@/components/fonts";
import { Button, Card, EmptyState } from "@/components/ui";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

export const metadata: Metadata = {
  title: `${ar.errorPages.notFoundTitle} · ${en.errorPages.notFoundTitle}`,
  robots: { index: false, follow: false },
};

/** An address that matches no page. It has no language, so it shows both. */
export default function GlobalNotFound() {
  return (
    <html lang="ar" dir="rtl">
      <body className={FONT_CLASS}>
        <main className="grid min-h-dvh place-items-center p-4">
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
      </body>
    </html>
  );
}
