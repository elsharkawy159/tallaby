/** Results of the Freelancers actions (ROADMAP.md F-182). Message keys sit under `freelancers.messages`. */
export type FreelancerActionError =
  | "invalidInput"
  | "notFound"
  | "busy"
  | "suspended"
  | "generic";
type Failed = { success: false; messageKey: FreelancerActionError };

export type RevealContactResult = { success: true; url: string } | Failed;
export type ReportFreelancerResult = { success: true; messageKey: "reported" | "alreadyReported" } | Failed;
