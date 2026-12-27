"use client";

import { useEffect } from "react";

/**
 * The last resort: a page outside (main)/error.tsx threw (login, signup, the
 * website builder, the frame itself). It replaces the whole document, so it has
 * no locale, theme or styles of its own: both languages, plain inline styles.
 *
 * The words are the `errorPages` ones of messages/ar.json and en.json, written
 * here because importing those files would put all of the dashboard's text in
 * every page's JavaScript. global-error.test.ts keeps them the same.
 */
export const GLOBAL_ERROR_TEXT = {
  ar: {
    errorTitle: "تعذّر تحميل هذه الصفحة",
    errorBody: "حدث خطأ غير متوقع. أعد المحاولة، وإذا تكررت المشكلة تواصل مع الدعم.",
    retry: "إعادة المحاولة",
    home: "العودة إلى لوحة التحكم",
  },
  en: {
    errorTitle: "This page couldn't load",
    errorBody: "Something unexpected went wrong. Try again, and if it keeps happening, contact support.",
    retry: "Try again",
    home: "Back to the dashboard",
  },
} as const;

const button = { display: "inline-block", padding: "10px 18px", borderRadius: 999, font: "inherit", fontWeight: 700, fontSize: 14, cursor: "pointer", textDecoration: "none" } as const;
const solid = { ...button, border: "1.5px solid #12323b", background: "#12323b", color: "#fff" };
const outline = { ...button, border: "1.5px solid #cfd8d6", background: "#fff", color: "#12323b" };

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, background: "#f6f7f6", color: "#12323b", fontFamily: "system-ui, 'Segoe UI', Tahoma, sans-serif" }}>
        <title>{`${GLOBAL_ERROR_TEXT.ar.errorTitle} · ${GLOBAL_ERROR_TEXT.en.errorTitle}`}</title>
        <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16, boxSizing: "border-box" }}>
          <div style={{ width: "100%", maxWidth: 480, background: "#fff", border: "1px solid #e3e8e6", borderRadius: 20, overflow: "hidden" }}>
            {(["ar", "en"] as const).map((locale) => {
              const text = GLOBAL_ERROR_TEXT[locale];
              const Title = locale === "ar" ? "h1" : "h2";
              return (
                <section key={locale} lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} style={{ padding: "28px 24px", textAlign: "center", borderTop: locale === "en" ? "1px solid #e3e8e6" : undefined }}>
                  <Title style={{ margin: 0, fontSize: 18 }}>{text.errorTitle}</Title>
                  <p style={{ margin: "8px 0 18px", fontSize: 14, lineHeight: 1.7, color: "#4d646b" }}>{text.errorBody}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
                    <button type="button" style={solid} onClick={() => retry()}>
                      {text.retry}
                    </button>
                    {/* A full load on purpose: what failed may be the app's own frame. */}
                    <a href={locale === "ar" ? "/" : "/en"} style={outline}>
                      {text.home}
                    </a>
                  </div>
                </section>
              );
            })}
          </div>
        </main>
      </body>
    </html>
  );
}
