import type { z } from "zod";

/** The names of the fields a schema refuses. The pages have their own words for each, so zod's messages aren't used. */
export function fieldErrors(schema: z.ZodType, input: unknown): string[] {
  const result = schema.safeParse(input);
  return result.success ? [] : [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
}
