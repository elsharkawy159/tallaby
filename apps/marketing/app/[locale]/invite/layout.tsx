import type { Metadata, Viewport } from "next";
import { MarketingThemeProvider } from "@/components/marketing/site/theme-provider.client";
import "../(marketing)/marketing.css";

/**
 * Pages that open from an invite email (ROADMAP.md F-202d). Their address holds a token, so
 * they are outside (marketing): no Meta Pixel, no Google Analytics (`isInvitePath`), nothing
 * in search, and no referrer for the pages they link to.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  icons: { icon: "/favicon.ico", apple: "/logo-mark.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e171a" },
  ],
};

export default function InviteLayout({ children }: { children: React.ReactNode }) {
  return <MarketingThemeProvider>{children}</MarketingThemeProvider>;
}
