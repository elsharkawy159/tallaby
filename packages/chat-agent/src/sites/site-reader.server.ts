import { createGet, type ReadDeps } from "@workspace/store-reader";

const AGENT = "TallabyChat";

/** How we open outside websites. One for the whole server, so connections to a store are used again. */
export const siteReader: ReadDeps = { get: createGet(`${AGENT}/1.0 (+https://chat.tallaby.com)`), agent: AGENT };
