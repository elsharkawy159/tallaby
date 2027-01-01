import { expect, it } from "vitest";
import { z } from "zod";
import { runTurn, type AiFeature, type AiQuota, type TurnDeps } from "./index";

/** A new AI feature is only its own definition: this one names a colour. */
const colourNamer: AiFeature<{ hex: string }, null, { name: string }, string> = {
  id: "example_colour",
  system: "Name the colour in one word.",
  output: z.object({ name: z.string() }),
  limits: { maxPromptChars: 200, maxOutputTokens: 20, budgetMs: 5_000 },
  ready: ({ hex }) => (hex === "#000000" ? "black" : null),
  facts: async () => null,
  prompt: ({ hex }) => hex,
  check: ({ name }) => (name ? { ok: true, answer: name } : { ok: false, reason: "empty" }),
};
const unlimited: AiQuota = { claim: async (id) => ({ ok: true, claimId: id }), refund: async () => {}, balance: async () => null };

it("runs a feature from its definition alone", async () => {
  const generate = (async () => ({ object: { name: "red" }, usage: {}, modelId: "m" })) as unknown as TurnDeps["generate"];
  expect(await runTurn(colourNamer, { hex: "#ff0000" }, { turnId: "1", sellerId: "s", refId: "r", quota: unlimited }, { generate })).toMatchObject({ status: "answered", answer: "red" });
});
