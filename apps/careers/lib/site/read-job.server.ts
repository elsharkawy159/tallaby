import { cache } from "react";
import { getPublicJob } from "@workspace/lib/careers/server";

/** One read for the page and its metadata. */
export const readJob = cache(getPublicJob);
