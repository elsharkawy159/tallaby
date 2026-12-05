/**
 * The page a store's `GET /souq/add` answers with (F-118e): it adds nothing,
 * its script posts to the same address (the token stays in the query) and then
 * replaces itself with the cart, checkout or product page, so Back never adds
 * again. Without JavaScript, or when the post fails, the button posts the form
 * and gets a 303. Pure; nothing from the request is written into the HTML.
 */

import type { SouqLocale } from "./souq-links.lib";

export type SouqHandoffTexts = { opening: string; continue: string };

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const SCRIPT = `(function(){var f=document.getElementById("f");f.hidden=true;
fetch(location.href,{method:"POST",credentials:"same-origin",headers:{Accept:"application/json"}})
.then(function(r){if(!r.ok)throw new Error();return r.json()})
.then(function(d){if(!d.location)throw new Error();location.replace(d.location)})
.catch(function(){f.hidden=false})})()`;

/** The referrer meta wins over next.config's baseline header: the token in this address goes to no one. */
export function souqHandoffPage(locale: SouqLocale, texts: SouqHandoffTexts): string {
  const opening = escapeHtml(texts.opening);
  return `<!doctype html>
<html lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
<title>${opening}</title>
<style>
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font:16px/1.5 system-ui,sans-serif;color:#16202a;background:#fff}
p{margin:0}
button{min-height:44px;padding:0 24px;border:0;border-radius:8px;font:inherit;font-weight:700;color:#fff;background:#16202a;cursor:pointer}
</style>
</head>
<body>
<p role="status">${opening}</p>
<form method="post" id="f"><button type="submit">${escapeHtml(texts.continue)}</button></form>
<script>${SCRIPT}</script>
</body>
</html>`;
}
