/**
 * The static shell's stand-in for a Souq page that reads the URL's query
 * (filters, sort, page, search): the header and footer are prerendered, the
 * page itself streams in (Cache Components). Holds the space, so nothing jumps.
 */
export function SouqPageFallback() {
  return <main aria-busy="true" className="mx-auto min-h-[70vh] w-full max-w-[1440px]" />;
}
