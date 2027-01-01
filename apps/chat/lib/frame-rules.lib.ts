/** Who may show a website's chat in a frame: that website, with and without www, and our own pages. */
export function frameAncestors(site: { host: string; website: string } | null): string {
  if (!site) return "frame-ancestors 'none'";
  // A page on http can't be matched by a name alone: our frame is on https.
  const schemes = site.website.startsWith("http:") ? ["https", "http"] : ["https"];
  return `frame-ancestors 'self' ${schemes.flatMap((scheme) => [`${scheme}://${site.host}`, `${scheme}://www.${site.host}`]).join(" ")}`;
}

/** Whether a browser says the request comes from a page of this website. */
export function isFromSite(origin: string | null, host: string): boolean {
  try {
    return new URL(origin ?? "").hostname.replace(/^www\./, "") === host;
  } catch {
    return false;
  }
}
