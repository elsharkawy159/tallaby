import { Alexandria, Almarai, Amiri, Aref_Ruqaa, Baloo_Bhaijaan_2, Cairo, Changa, Cormorant_Garamond, DM_Sans, El_Messiri, Harmattan, IBM_Plex_Sans_Arabic, Inter, Kufam, Lalezar, Lateef, Lemonada, Lora, Mada, Manrope, Marhey, Markazi_Text, Montserrat, Noto_Kufi_Arabic, Noto_Naskh_Arabic, Noto_Sans_Arabic, Outfit, Playfair_Display, Poppins, Readex_Pro, Reem_Kufi, Rubik, Scheherazade_New, Space_Grotesk, Tajawal, Vazirmatn, Zain } from "next/font/google";

/** The storefront's default typeface (Tallaby Classic); covers Arabic and Latin. */
export const storefrontFont = Readex_Pro({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-storefront",
});

/*
 * Fonts a store's design system may pick on Website › Design system
 * (PLAN.md P4-13; the list and CSS variables are STORE_FONTS in
 * @workspace/store-sections). Not preloaded: a browser only downloads a font
 * the page actually uses, so stores on the default font pay nothing.
 */
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-sf-cairo", preload: false });
const tajawal = Tajawal({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-sf-tajawal", preload: false });
const almarai = Almarai({ subsets: ["arabic", "latin"], weight: ["400", "700"], variable: "--font-sf-almarai", preload: false });
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sf-plex-arabic",
  preload: false,
});
const notoKufi = Noto_Kufi_Arabic({ subsets: ["arabic", "latin"], variable: "--font-sf-noto-kufi", preload: false });
const elMessiri = El_Messiri({ subsets: ["arabic", "latin"], variable: "--font-sf-el-messiri", preload: false });
const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"], variable: "--font-sf-amiri", preload: false });
const rubik = Rubik({ subsets: ["arabic", "latin"], variable: "--font-sf-rubik", preload: false });
const notoSansArabic = Noto_Sans_Arabic({ subsets: ["arabic", "latin"], variable: "--font-sf-noto-sans-arabic", preload: false });
const alexandria = Alexandria({ subsets: ["arabic", "latin"], variable: "--font-sf-alexandria", preload: false });
const changa = Changa({ subsets: ["arabic", "latin"], variable: "--font-sf-changa", preload: false });
const notoNaskh = Noto_Naskh_Arabic({ subsets: ["arabic", "latin"], variable: "--font-sf-noto-naskh", preload: false });
const lalezar = Lalezar({ subsets: ["arabic", "latin"], weight: "400", variable: "--font-sf-lalezar", preload: false });
const arefRuqaa = Aref_Ruqaa({ subsets: ["arabic", "latin"], weight: ["400", "700"], variable: "--font-sf-aref-ruqaa", preload: false });
const reemKufi = Reem_Kufi({ subsets: ["arabic", "latin"], variable: "--font-sf-reem-kufi", preload: false });
const balooBhaijaan = Baloo_Bhaijaan_2({ subsets: ["arabic", "latin"], variable: "--font-sf-baloo-bhaijaan", preload: false });
const lemonada = Lemonada({ subsets: ["arabic", "latin"], variable: "--font-sf-lemonada", preload: false });
// More Arabic-and-Latin fonts (owner, 2026-11-28).
const mada = Mada({ subsets: ["arabic", "latin"], variable: "--font-sf-mada", preload: false });
const vazirmatn = Vazirmatn({ subsets: ["arabic", "latin"], variable: "--font-sf-vazirmatn", preload: false });
const zain = Zain({ subsets: ["arabic", "latin"], weight: ["400", "700"], variable: "--font-sf-zain", preload: false });
const kufam = Kufam({ subsets: ["arabic", "latin"], variable: "--font-sf-kufam", preload: false });
const markazi = Markazi_Text({ subsets: ["arabic", "latin"], variable: "--font-sf-markazi", preload: false });
const marhey = Marhey({ subsets: ["arabic", "latin"], variable: "--font-sf-marhey", preload: false });
const harmattan = Harmattan({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-sf-harmattan", preload: false });
const scheherazade = Scheherazade_New({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-sf-scheherazade", preload: false });
const lateef = Lateef({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-sf-lateef", preload: false });
// Latin-only fonts: English storefront pages only (STORE_FONTS `latinOnly`).
const inter = Inter({ subsets: ["latin"], variable: "--font-sf-inter", preload: false });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sf-poppins", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-sf-dm-sans", preload: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-sf-manrope", preload: false });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-sf-montserrat", preload: false });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-sf-outfit", preload: false });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-sf-space-grotesk", preload: false });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-sf-playfair", preload: false });
const lora = Lora({ subsets: ["latin"], variable: "--font-sf-lora", preload: false });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], variable: "--font-sf-cormorant", preload: false });

/** Class names defining every store font variable (put on the storefront root). */
export const storeFontVariables = [cairo, tajawal, almarai, plexArabic, notoKufi, elMessiri, amiri, rubik, notoSansArabic, alexandria, changa, notoNaskh, lalezar, arefRuqaa, reemKufi, balooBhaijaan, lemonada, mada, vazirmatn, zain, kufam, markazi, marhey, harmattan, scheherazade, lateef, inter, poppins, dmSans, manrope, montserrat, outfit, spaceGrotesk, playfair, lora, cormorant].map((font) => font.variable).join(" ");
