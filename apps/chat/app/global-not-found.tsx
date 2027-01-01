import type { Metadata } from "next";
import "@workspace/ui/globals.css";
import "./globals.css";
import { FONT_CLASS } from "@/components/fonts";
import { NOT_FOUND_TITLE, NotFoundCard } from "@/components/not-found-card";

export const metadata: Metadata = {
  title: NOT_FOUND_TITLE,
  robots: { index: false, follow: false },
};

/** An address that matches no page. */
export default function GlobalNotFound() {
  return (
    <html lang="ar" dir="rtl">
      <body className={FONT_CLASS}>
        <NotFoundCard />
      </body>
    </html>
  );
}
