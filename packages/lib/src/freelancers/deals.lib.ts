/**
 * Service requests, quotes, projects and reviews on talent.tallaby.com
 * (ROADMAP.md F-189f, 0231). Pure: limits, input rules and what each side can
 * do. Safe on the client. Tallaby takes no payment, so nothing here says "paid".
 */
import { z } from "zod";
import { CHAT_MESSAGE_MAX, talentFileIds } from "./chat.lib";
import { FREELANCER_CURRENCIES, isUuid, talentFields } from "./freelancers.lib";
import { calendarDay, JOB_DAYS_MAX } from "./jobs.lib";

const { text, price } = talentFields;
const uuid = z.string().refine(isUuid);

export const REQUEST_STATUSES = ["open", "accepted", "declined", "cancelled"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const QUOTE_STATUSES = ["sent", "accepted", "declined", "withdrawn"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export const PROJECT_STATUSES = ["pending", "in_progress", "delivered", "revision_requested", "completed", "cancelled"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type ProjectEventKind = "created" | "started" | Exclude<ProjectStatus, "pending" | "in_progress">;

/** Same caps as the 0231 CHECK constraints. The details are the message's text. */
export const DEAL_DETAILS_MIN = 10;
export const DEAL_DETAILS_MAX = CHAT_MESSAGE_MAX;
export const QUOTE_TITLE_MIN = 5;
export const QUOTE_TITLE_MAX = 100;
export const PROJECT_NOTE_MIN = 3;
export const PROJECT_NOTE_MAX = 3000;
export const REVIEW_COMMENT_MAX = 500;
export const REVIEW_REPLY_MIN = 2;

export const talentRequestSchema = z.object({
  /** The message's, made by the page: a retry sends it once. */
  id: uuid,
  serviceId: uuid,
  details: text(DEAL_DETAILS_MIN, DEAL_DETAILS_MAX),
  /** Null: the client leaves the price to the freelancer. */
  budget: price,
  currency: z.enum(FREELANCER_CURRENCIES),
  fileIds: talentFileIds,
});
export type TalentRequestInput = z.input<typeof talentRequestSchema>;

export const talentQuoteSchema = z.object({
  id: uuid,
  conversationId: uuid,
  /** The request it answers. */
  requestId: uuid.nullable(),
  title: text(QUOTE_TITLE_MIN, QUOTE_TITLE_MAX),
  details: text(DEAL_DETAILS_MIN, DEAL_DETAILS_MAX),
  price: price.refine((value) => value !== null).transform((value) => value ?? ""),
  currency: z.enum(FREELANCER_CURRENCIES),
  deliveryDays: z.number().int().min(1).max(JOB_DAYS_MAX),
  validUntil: z.union([z.literal("").transform(() => null), calendarDay]).nullable(),
  fileIds: talentFileIds,
});
export type TalentQuoteInput = z.input<typeof talentQuoteSchema>;

/**
 * What each side can do next. The client confirms the end, also of work that
 * came another way than "Deliver". After a delivery the freelancer can't cancel,
 * so nobody escapes a review.
 */
const MOVES: Record<"work" | "hire", Partial<Record<ProjectStatus, readonly ProjectStatus[]>>> = {
  work: { pending: ["in_progress", "cancelled"], in_progress: ["delivered", "cancelled"], revision_requested: ["delivered", "cancelled"] },
  hire: {
    pending: ["cancelled"],
    in_progress: ["completed", "cancelled"],
    delivered: ["completed", "revision_requested", "cancelled"],
    revision_requested: ["completed", "cancelled"],
  },
};
export const projectMoves = (side: "work" | "hire", status: ProjectStatus): readonly ProjectStatus[] => MOVES[side][status] ?? [];
export const isProjectOpen = (status: ProjectStatus) => status !== "completed" && status !== "cancelled";

export const projectMoveSchema = z
  .object({ to: z.enum(PROJECT_STATUSES), note: text(0, PROJECT_NOTE_MAX), fileIds: talentFileIds })
  // The client has to say what to change, and a delivery holds something.
  .refine(({ to, note }) => to !== "revision_requested" || note.length >= PROJECT_NOTE_MIN, { path: ["note"] })
  .refine(({ to, note, fileIds }) => to !== "delivered" || note.length >= PROJECT_NOTE_MIN || fileIds.length > 0, { path: ["note"] })
  .refine(({ to, fileIds }) => to === "delivered" || to === "revision_requested" || fileIds.length === 0, { path: ["fileIds"] });
export type ProjectMoveInput = z.input<typeof projectMoveSchema>;

export const talentReviewSchema = z.object({
  stars: z.number().int().min(1).max(5),
  comment: text(0, REVIEW_COMMENT_MAX).transform((value) => value || null),
});
export type TalentReviewInput = z.input<typeof talentReviewSchema>;
export const reviewReplySchema = text(REVIEW_REPLY_MIN, REVIEW_COMMENT_MAX);
