// Redirects for this app, read by next.config.mjs. Add a row here to send a
// path somewhere else; `destination` may be a path or a full URL.
// `permanent: true` (308) is cached by browsers for good, so use it only when
// the old path will never come back; otherwise leave it false (307).
// tallaby.com's own redirects are in apps/marketing. The default locale (ar) has no
// prefix, so list the /en variant too.

export const redirects = [
  // The marketplace seller pages are gone.
  { source: "/become-seller", destination: "/", permanent: true },
  { source: "/sell", destination: "/", permanent: true },
];
