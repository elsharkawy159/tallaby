import { Montserrat, Noto_Kufi_Arabic } from "next/font/google";

/**
 * The root layout's two fonts again, preloaded: Souq's text uses them, store
 * pages don't. Keep the options in step with app/[locale]/layout.tsx.
 */
const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["400", "500", "600", "700", "800"],
});

const notoKufiArabic = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-kufi-arabic",
  weight: ["400", "500", "600", "700", "800"],
});

export const souqFontVariables = (locale: "ar" | "en") => (locale === "ar" ? `${notoKufiArabic.variable} ${montserrat.variable}` : montserrat.variable);
