import { Montserrat, Noto_Kufi_Arabic } from "next/font/google";

// No Arial stand-in: it would draw the Arabic letters on English pages before the Arabic font gets a turn.
const montserrat = Montserrat({ adjustFontFallback: false, subsets: ["latin"], variable: "--font-montserrat", weight: ["400", "500", "600", "700"] });
const notoKufiArabic = Noto_Kufi_Arabic({ subsets: ["arabic"], variable: "--font-noto-kufi-arabic", weight: ["400", "500", "600", "700"] });

/** The body's fonts. Both on every page: names and services in Arabic also show on the English pages. */
export const FONT_CLASS = `${notoKufiArabic.variable} ${montserrat.variable}`;
