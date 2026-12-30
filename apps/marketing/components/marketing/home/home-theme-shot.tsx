import Image from "next/image";
import { templateShotPath } from "@workspace/store-sections/template-preview";
import { cn } from "@workspace/ui/lib/utils";

/** The themes the home page's mock-ups show; their screenshots are the gallery cards' own files (home-theme-shot.test.ts checks they exist). */
export const HOME_SHOT_THEMES = { steps: ["liwan", "razaz", "hibr"], editor: "razaz", ai: "mahd" } as const;

/** The public path of a theme's desktop screenshot in the page's language: 600 px wide, or 1200 px with `large`. */
export function themeShotPath(theme: string, locale: string, large = false): string {
  return templateShotPath(`${theme}.${locale === "ar" ? "ar" : "en"}${large ? ".lg" : ""}`);
}

/** The top of a theme's home page, cropped to its frame (`className` sets the size). Decorative. */
export function HomeThemeShot({ theme, locale, large, className }: { theme: string; locale: string; large?: boolean; className?: string }) {
  // The files are already card-sized webp: served as they are.
  return (
    <span className={cn("relative block overflow-hidden rounded-xl bg-tint", className)}>
      <Image src={themeShotPath(theme, locale, large)} alt="" fill unoptimized className="object-cover object-top" />
    </span>
  );
}
