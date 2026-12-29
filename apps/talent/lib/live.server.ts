import { createSignals } from "@workspace/redis";

/** "Look again", for each open page of a person (ROADMAP.md F-189e). The key is their id. */
export const live = createSignals("talent-live");
