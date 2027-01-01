// A development deployment (APP_ENV=development, the stage apps on Vercel) must
// stay out of search engines. Anything else, unset included, is production and
// is left exactly as it was. No robots.txt block: a crawler has to fetch a page
// to see that it must not index it.

const HEADER = { key: "X-Robots-Tag", value: "noindex, nofollow" };

const isDevelopment = (env) => env.APP_ENV === "development";

/** Wraps a Next config so every path of a development deployment is noindex. */
export function withDevNoindex(config, env = process.env) {
  if (!isDevelopment(env)) return config;
  const own = config.headers;
  return {
    ...config,
    async headers() {
      // Last, because the last rule wins for the same header key.
      return [...(own ? await own() : []), { source: "/:path*", headers: [HEADER] }];
    },
  };
}

/** The same for a plain `Response` (the backend, which is not a Next app). */
export function noindexResponse(response, env = process.env) {
  if (!isDevelopment(env)) return response;
  const marked = new Response(response.body, response);
  marked.headers.set(HEADER.key, HEADER.value);
  return marked;
}
