"use client";

import { catchError, type ErrorInfo } from "next/error";
import { LoadError } from "./load-error.client";

/** Shows LoadError in place of a section that failed; the rest of the page stays. Next logs the error on the server. */
export const SectionBoundary = catchError(function SectionError({ message }: { message: string }, { retry }: ErrorInfo) {
  return <LoadError message={message} onRetry={retry} />;
});
