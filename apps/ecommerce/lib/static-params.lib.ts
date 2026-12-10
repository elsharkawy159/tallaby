/**
 * Placeholder for `generateStaticParams` of routes whose real params are only
 * known at request time (a store's subdomain, a Souq slug). Under Cache
 * Components an empty list is a build error, so these routes list this one
 * value (Next 16.5 docs: messages/empty-generate-static-params.md, "Use a
 * placeholder param"); the route answers it with a 404 before reading any
 * data. Every real value is still rendered on its first visit and kept (ISR).
 */
export const PLACEHOLDER_PARAM = "__placeholder__";

/** Whether a route param is the build-time placeholder (no real store subdomain or slug uses it). */
export function isPlaceholderParam(value: string): boolean {
  return value === PLACEHOLDER_PARAM;
}
