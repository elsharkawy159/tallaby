import { isValidIntegrationId, type PixelProvider } from "@workspace/lib/integrations/validate";

/**
 * The fixed script templates of a store's Meta, TikTok and Snap pixels
 * (CLAUDE.md rule 9). Each takes every pixel id of the store (F-120): all are
 * loaded once and one `track` call reaches them all. Ids are checked again
 * here, right before they are written into a script; null when none is valid.
 */

const validIds = (provider: PixelProvider, ids: readonly string[]) => [...new Set(ids.filter((id) => isValidIntegrationId(provider, id)))];

export function metaPixelSnippet(pixelIds: readonly string[]): string | null {
  const ids = validIds("meta_pixel", pixelIds);
  if (!ids.length) return null;
  return `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');${ids.map((id) => `fbq('init','${id}');`).join("")}fbq('track','PageView');`;
}

/** TikTok's base code (Pixel v1.3). Its history observer sends the page view on client navigation. */
export function tiktokPixelSnippet(pixelIds: readonly string[]): string | null {
  const ids = validIds("tiktok_pixel", pixelIds);
  if (!ids.length) return null;
  return `!function (w, d, t) {w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)}; ${ids.map((id) => `ttq.load('${id}');`).join("")} ttq.page();}(window, document, 'ttq');`;
}

/** Snap's standard snippet, with its implicit global `r` declared. */
export function snapPixelSnippet(pixelIds: readonly string[]): string | null {
  const ids = validIds("snapchat_pixel", pixelIds);
  if (!ids.length) return null;
  return `(function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[];var s='script';var r=t.createElement(s);r.async=!0;r.src=n;var u=t.getElementsByTagName(s)[0];u.parentNode.insertBefore(r,u);})(window,document,'https://sc-static.net/scevent.min.js');${ids.map((id) => `snaptr('init','${id}',{});`).join("")}snaptr('track','PAGE_VIEW');`;
}
