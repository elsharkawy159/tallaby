import { Montserrat, Noto_Kufi_Arabic } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { QueryProvider } from "@/providers/query-provider";
import { DirectionProvider } from "@workspace/ui/components/direction";
import "./globals.css";
import "@workspace/ui/globals.css";
import { Toaster } from "@workspace/ui/components/sonner";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["400", "500", "600", "700"],
});

const notoKufiArabic = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-kufi-arabic",
  weight: ["400", "500", "600", "700"],
});

// Vercel: the deployment URL. Self-hosted (Hetzner): the image's public URL
// (NEXT_PUBLIC_SITE_URL, baked at build time). Else local dev.
const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata = {
  metadataBase: new URL(defaultUrl),
  title: { default: "Tallaby Admin", template: "%s · Tallaby Admin" },
  description: "Tallaby Admin",
  icons: {
    apple: [{ url: "/logo/logo.png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Tallaby Admin",
    statusBarStyle: "default",
  },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <meta name="robots" content="noindex, nofollow" />
      </head>
      <body
        className={`${montserrat.variable} ${notoKufiArabic.variable} font-montserrat bg-background text-foreground`}
      >
        <DirectionProvider direction="ltr">
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <QueryProvider>{children}</QueryProvider>
            <Toaster />
          </ThemeProvider>
        </DirectionProvider>
      </body>
    </html>
  );
}
