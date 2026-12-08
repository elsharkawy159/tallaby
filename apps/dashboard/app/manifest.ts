import type { MetadataRoute } from "next";
import { defaultLocale } from "@/i18n/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Tallaby",
    short_name: "Tallaby",
    description:
      "Manage your Tallaby store — products, orders, payouts and marketing.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    orientation: "any",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    categories: ["business", "productivity"],
    // The manifest is served once at /manifest.webmanifest and the locale is
    // cookie-driven, so it can only describe the default locale.
    lang: defaultLocale,
    dir: defaultLocale === "ar" ? "rtl" : "ltr",
    scope: "/",
  };
}
