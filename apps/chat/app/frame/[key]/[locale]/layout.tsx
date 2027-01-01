import type { Metadata } from "next";
import "@workspace/ui/globals.css";
import "./frame.css";
import { toLocale } from "@/lib/messages";

export const metadata: Metadata = { title: "Tallaby Chat", robots: { index: false, follow: false } };

export default async function FrameLayout({ children, params }: LayoutProps<"/frame/[key]/[locale]">) {
  const locale = toLocale((await params).locale);
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body>{children}</body>
    </html>
  );
}
