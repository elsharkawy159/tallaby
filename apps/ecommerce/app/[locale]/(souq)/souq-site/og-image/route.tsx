import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { SOUQ_SITE_NAME } from "@/lib/souq/souq-meta.lib";
import { SOUQ_SHARE_IMAGE_SIZE, SOUQ_SHARE_IMAGE_TEAL, SOUQ_SHARE_IMAGE_AMBER } from "@/lib/souq/souq-share-image.lib";

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateStaticParams() {
  return [{ locale: "ar" }, { locale: "en" }];
}

/**
 * Cairo Bold from assets/fonts (Noto Kufi Arabic, the site font, fails in satori:
 * its GSUB has a lookup type 5 format 3 that satori cannot read) . Traced by next.config.mjs; no network fetch at render time.
 */
const FONT = readFile(path.join(process.cwd(), "assets/fonts/Cairo-Bold.ttf"));

/**
 * The Souq share card (F-118g): `souq.tallaby.com/og-image` (Arabic) and
 * `/en/og-image`, 1200×630 PNG, reached only through the rewrite in
 * lib/souq-routing.ts. No `.png` suffix: the proxy matcher skips those paths.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale === "en" ? "en" : "ar";
  const [t, font] = await Promise.all([getTranslations({ locale, namespace: "souq.home" }), FONT]);
  const { width, height } = SOUQ_SHARE_IMAGE_SIZE;
  const rtl = locale === "ar";
  /** Satori does not reorder Arabic words, so an Arabic line is a wrapping row-reverse of its words. */
  const line = (text: string, gap: number) => (
    <div style={{ display: "flex", flexDirection: rtl ? "row-reverse" : "row", flexWrap: "wrap", justifyContent: "center" }}>
      {text.split(" ").map((word, i) => (
        <div key={i} style={{ display: "flex", margin: `0 ${gap}px` }}>{word}</div>
      ))}
    </div>
  );
  const dot = (size: number, color: string, extra: Record<string, number>) => (
    <div style={{ position: "absolute", width: size, height: size, borderRadius: size, background: color, display: "flex", ...extra }} />
  );
  return new ImageResponse(
    (
      <div
        style={{
          width,
          height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: SOUQ_SHARE_IMAGE_TEAL,
          color: "#ffffff",
          fontFamily: "Cairo",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {dot(520, "rgba(253,173,40,0.14)", { top: -220, right: -140 })}
        {dot(340, "rgba(255,255,255,0.07)", { bottom: -150, left: -90 })}
        {dot(36, SOUQ_SHARE_IMAGE_AMBER, { top: 90, left: 150 })}
        {dot(22, SOUQ_SHARE_IMAGE_AMBER, { bottom: 110, right: 190 })}
        <div style={{ display: "flex", width: 140, height: 12, borderRadius: 6, background: SOUQ_SHARE_IMAGE_AMBER, marginBottom: 44 }} />
        <div style={{ display: "flex", fontSize: 148, fontWeight: 700, lineHeight: 1.3 }}>{line(SOUQ_SITE_NAME[locale], 14)}</div>
        <div
          style={{
            display: "flex",
            marginTop: 30,
            maxWidth: 1080,
            textAlign: "center",
            fontSize: 44,
            lineHeight: 1.5,
            color: SOUQ_SHARE_IMAGE_AMBER,
          }}
        >
          {line(t("heroTitle"), 7)}
        </div>
      </div>
    ),
    {
      width,
      height,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
      fonts: [{ name: "Cairo", data: font, weight: 700, style: "normal" }],
    },
  );
}
