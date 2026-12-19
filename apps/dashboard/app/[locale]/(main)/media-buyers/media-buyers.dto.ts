/** Media Buyers page (ROADMAP.md F-151): the result of the Report action, as a message key under `mediaBuyers.report.messages`. */
export type ReportMediaBuyerActionResult =
  | { success: true; messageKey: "reported" | "alreadyReported" }
  | { success: false; messageKey: "invalidInput" | "notFound" | "rateLimited" | "suspended" | "generic" };
