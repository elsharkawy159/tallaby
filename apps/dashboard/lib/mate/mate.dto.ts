import { z } from "zod";
import type { StoreHealth } from "@workspace/lib/stores/health";

/**
 * Tallaby Mate, the dashboard help chat (ROADMAP.md F-135c,
 * docs/plans/tallaby-mate.md §4): what the panel sends and what the server
 * answers. The panel (F-135d) imports these types; nothing here is server-only.
 */

export const MATE_FEATURE = "mate";

export const MATE_LIMITS = {
  /** One question, after trimming. */
  maxMessageLength: 500,
  /** Earlier turns the panel may send. */
  maxHistoryItems: 6,
  maxHistoryItemLength: 600,
  maxHistoryTotalLength: 3000,
  maxPagePathLength: 300,
} as const;

export const MATE_LOCALES = ["ar", "en"] as const;
export type MateLocale = (typeof MATE_LOCALES)[number];

export const mateHistoryItemSchema = z.object({
  role: z.enum(["user", "mate"]),
  text: z.string().max(MATE_LIMITS.maxHistoryItemLength),
});

export const mateRequestSchema = z.object({
  message: z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(1).max(MATE_LIMITS.maxMessageLength)),
  history: z
    .array(mateHistoryItemSchema)
    .max(MATE_LIMITS.maxHistoryItems)
    .default([])
    .refine((items) => items.reduce((sum, item) => sum + item.text.length, 0) <= MATE_LIMITS.maxHistoryTotalLength, {
      message: "history too long",
    }),
  pagePath: z.string().max(MATE_LIMITS.maxPagePathLength).startsWith("/"),
  storeId: z.string().uuid().optional(),
  locale: z.enum(MATE_LOCALES),
});

export type MateRequest = z.output<typeof mateRequestSchema>;
export type MateHistoryItem = z.output<typeof mateHistoryItemSchema>;

export const mateFeedbackSchema = z.object({
  questionId: z.string().uuid(),
  value: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
});

export type MateFeedbackRequest = z.output<typeof mateFeedbackSchema>;

/** How the code sorted the question; also the log's `intent` (0204). */
export type MateIntent = "help" | "health" | "canned" | "off_topic";

/**
 * A button under the answer. The AI never writes an href: the code builds
 * every one from the docs paths it sent and DOCS_LINKS (mate-links.lib.ts).
 */
export type MateLink =
  /** A dashboard page, without the locale prefix, with the verified store id. `docsPath` is its guide. */
  | { kind: "page"; href: string; docsPath: string }
  /**
   * An absolute docs.tallaby.com address in the seller's language, with the
   * page's title in that language (the Sources tooltip). Answers kept in the
   * tab from before the title was added have none, so the panel falls back.
   */
  | { kind: "docs"; href: string; title?: string };

export type MateErrorCode =
  | "unauthorized"
  | "notFound"
  | "disabled"
  | "invalid"
  | "tooLong"
  | "rateLimited"
  | "dailyLimit"
  | "noCredits"
  | "busy"
  | "timeout"
  | "failed";

export type MateSuccess = {
  ok: true;
  /** The log row, for 👍/👎; null when the question wasn't logged. */
  questionId: string | null;
  intent: MateIntent;
  answer: string;
  links: MateLink[];
  needsHuman: boolean;
  /** Only when the seller asked to reach our team: show the WhatsApp button. Never set by the AI. */
  showWhatsApp?: true;
  health?: StoreHealth;
  creditsRemaining?: number;
};

export type MateResponse = MateSuccess | { ok: false; error: MateErrorCode };

export type MateFeedbackResponse = { ok: true } | { ok: false; error: MateErrorCode };

/** The model's answer (§4 step 5). Clamped again in code (mate-answer.lib.ts, mate-links.lib.ts). */
export const mateOutputSchema = z.object({
  answer: z.string().max(1500).describe("The answer in the seller's language: short, numbered steps when there are steps. At most 1,200 characters."),
  docPaths: z
    .array(z.string().max(200))
    .max(2)
    .describe("At most 2 page paths from <docs> that answer the question, best first. Empty if none."),
  needsHuman: z.boolean().describe("True when the pages and facts don't answer the question."),
});

export type MateOutput = z.output<typeof mateOutputSchema>;
