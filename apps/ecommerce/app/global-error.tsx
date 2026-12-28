"use client";

import { useEffect } from "react";

/**
 * The last resort: the root layout itself failed, so there are no styles and no
 * messages. Both languages, because the page's own may be what failed.
 */
export default function GlobalError({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body>
        <main style={{ display: "grid", minHeight: "100vh", placeItems: "center", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "2rem" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", margin: 0 }}>تعذّر فتح الصفحة</h1>
            <p style={{ margin: "0.75rem 0 0" }}>حدث خطأ من جهتنا. حاول مرة أخرى بعد لحظات.</p>
            <p lang="en" dir="ltr" style={{ margin: "0.25rem 0 0", opacity: 0.7 }}>
              Something went wrong on our side. Please try again in a moment.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{ marginTop: "1.5rem", minHeight: 44, padding: "0 1.5rem", borderRadius: 999, border: 0, background: "#111", color: "#fff", font: "inherit", fontWeight: 600, cursor: "pointer" }}
            >
              حاول مرة أخرى · <span lang="en">Try again</span>
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
