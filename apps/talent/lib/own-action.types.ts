import type { TalentFieldProblem } from "@workspace/lib/freelancers";
import type { FileError, OwnError, SignUploadResult } from "@workspace/lib/freelancers/server";

/** What a form can be told. The keys of `errors` in the message files. */
export type ActionError = OwnError | Extract<SignUploadResult, { success: false }>["error"] | FileError | "signed_out" | "rate_limited" | "upload_limit" | "file_limit" | "id_pending" | "id_verified" | "photo_type" | "photo_size" | "generic";
export type ActionResult<T = unknown> = ({ error: null } & T) | { error: ActionError; /** What the automatic check refused, with `text_blocked`. */ problem?: TalentFieldProblem };
