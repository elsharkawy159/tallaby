import type { OwnError } from "@workspace/lib/freelancers/server";

/** What a form can be told. The keys of `errors` in the message files. */
export type ActionError = OwnError | "signed_out" | "rate_limited" | "generic";
export type ActionResult<T = unknown> = ({ error: null } & T) | { error: ActionError };
