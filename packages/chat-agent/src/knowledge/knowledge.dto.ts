import { z } from "zod";

/** The question buttons on the chat's first screen. */
export const MAX_BUTTONS = 4;
export const QUESTION_MAX = 200;
export const ANSWER_MAX = 1000;

export const knowledgeInputSchema = z.object({
  question: z.string().trim().min(1).max(QUESTION_MAX),
  answer: z.string().trim().min(1).max(ANSWER_MAX),
  isButton: z.boolean(),
});
export type KnowledgeInput = z.infer<typeof knowledgeInputSchema>;

/** One of the seller's own questions and answers. */
export type KnowledgeEntry = KnowledgeInput & { id: string };
