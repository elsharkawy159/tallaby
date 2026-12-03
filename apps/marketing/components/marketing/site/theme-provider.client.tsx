"use client";

import { ThemeProvider } from "next-themes";

/**
 * tallaby.com light/dark mode (owner, 2026-11-25). Follows the device by
 * default; the footer switch stores the visitor's choice in localStorage.
 * next-themes renders a small inline script that sets the `dark` class on
 * <html> before the page paints, so there is no flash of the wrong theme.
 * The docs (docs-site/layout.tsx) start dark instead (owner, 2026-12-03).
 */
export function MarketingThemeProvider({ children, defaultTheme = "system" }: { children: React.ReactNode; defaultTheme?: "system" | "dark" }) {
  return (
    <ThemeProvider attribute="class" defaultTheme={defaultTheme} enableSystem disableTransitionOnChange storageKey="tallaby-theme">
      {children}
    </ThemeProvider>
  );
}
