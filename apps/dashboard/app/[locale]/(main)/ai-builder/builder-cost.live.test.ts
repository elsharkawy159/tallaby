/**
 * What setting up one store with AI costs (ROADMAP.md F-158f, docs/ai.md rule
 * 12): every model call of a landing page for one product, and of a full store
 * with 20 products from a file or links, with the real prompts and schemas.
 *
 * Skipped by default. It calls the real model (about two cents) only with
 * `BUILDER_COST=live`; the key comes from the environment, else
 * `apps/dashboard/.env` (never printed). `BUILDER_COST=size` calls nothing and
 * prints how big each request is. The database is faked: nothing is written.
 *
 *   BUILDER_COST=live pnpm --filter dashboard exec vitest run builder-cost.live
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { getCodeTemplate, landingHome } from "@workspace/store-sections/templates";
import { bulkCopyOutputSchema } from "../stores/[storeId]/products/add/from-file/from-file.dto";
import { BULK_COPY_RULES } from "../stores/[storeId]/products/add/from-file/from-file-prompt.lib";
import { SETUP_AGENT_RULES, setupAgentOutputSchema, setupAgentText } from "./builder-agent.lib";
import { collectCopySlots, copyMaxTokens, copyPages } from "./builder-copy.lib";
import { INTAKE_SYSTEM_RULES, POLICY_SYSTEM_RULES, REVIEW_SYSTEM_RULES, SITE_COPY_SYSTEM_RULES, intakeRequestText, policyRequestText, reviewRequestText, siteCopyRequestText } from "./builder-prompts.lib";
import { builderIntakeOutputSchema, builderPolicyOutputSchema, builderReviewOutputSchema, builderSiteCopyOutputSchema, parseBuilderState, type BuilderState } from "./builder.dto";

type Row = { status: string; inputTokens: number | null; outputTokens: number | null; costMicroUsd: number };
const usage = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("@workspace/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/db")>()),
  db: { insert: () => ({ values: async (row: unknown) => void usage.rows.push(row) }) },
}));

const mode = process.env.BUILDER_COST;

function loadKey(): boolean {
  const name = "GOOGLE_GENERATIVE_AI_API_KEY";
  if (process.env[name]?.trim()) return true;
  try {
    const value = new RegExp(`^${name}=(.*)$`, "m").exec(readFileSync(path.resolve(__dirname, "../../../../.env"), "utf8"))?.[1]?.trim().replace(/^["']|["']$/g, "");
    if (value) process.env[name] = value;
    return Boolean(value);
  } catch {
    return false;
  }
}

type Call = { name: string; times: number; schema: z.ZodType; system: string; text: string; maxOutputTokens: number };

const PRODUCTS = ["شمعة فانيليا", "شمعة لافندر", "شمعة قرفة", "شمعة عود", "شمعة ورد", "شمعة قهوة", "شمعة ليمون", "شمعة مسك", "شمعة ياسمين", "شمعة خشب الصندل"];
const row = (name: string, i: number) => ({ row: i + 2, name, nameEn: null, price: 15_000 + i * 1000, compareAt: null, stock: 20, unlimited: false, images: ["https://shop.test/1.jpg"], category: null, description: "شمعة صويا يدوية في برطمان زجاج، وزنها 200 جرام.", sku: null });

function calls(storeType: BuilderState["storeType"]): Call[] {
  const landing = storeType === "landing";
  const count = landing ? 1 : 20;
  const about = landing ? "شمعة فانيليا صويا يدوية، اسم المتجر نور، هدية للبيت" : "متجر شموع صويا يدوية في القاهرة اسمه نور، شموع بروائح مختلفة وهدايا";
  const state: BuilderState = {
    ...parseBuilderState({}),
    flow: "v2",
    intakeDone: true,
    colorDone: true,
    styleDone: true,
    storeType,
    name: "نور",
    about,
    industryId: "home",
    tradeHint: "handmade candles",
    templateKey: "pure",
    fileRows: Array.from({ length: count }, (_, i) => row(`${PRODUCTS[i % PRODUCTS.length]} ${i + 1}`, i)),
    brief: { nameEn: "Noor", taglineAr: "شموع صويا يدوية", taglineEn: "Handmade soy candles", audience: "محبو الشموع", tone: "دافئ", styleWords: ["warm"] },
    facts: ["الشمع صويا طبيعي وبيقعد 40 ساعة"],
    shipping: { mode: "template", template: "egypt_flat", price: 60 },
    returns: { kind: "days", days: 14 },
  };
  const template = getCodeTemplate("pure")!;
  const pages = copyPages(template.config().pages).filter((page) => page.slug !== "product").map((page) => ({ content: page.isHome && landing ? { ...page.content, sections: landingHome(template.style[0]) } : page.content }));
  const slots = collectCopySlots(pages, "ar");
  return [
    { name: "read the form", times: 1, schema: builderIntakeOutputSchema, system: INTAKE_SYSTEM_RULES, text: intakeRequestText({ prompt: about, color: null, columns: null, productNames: [] }), maxOutputTokens: 900 },
    { name: "agent: opening line", times: 1, schema: setupAgentOutputSchema, system: SETUP_AGENT_RULES, text: setupAgentText(state, { text: null }), maxOutputTokens: 900 },
    { name: "agent: a message", times: 5, schema: setupAgentOutputSchema, system: SETUP_AGENT_RULES, text: setupAgentText(state, { text: "الشمع بيقعد 40 ساعة وخلي سعر التوصيل 70 واللون بني" }), maxOutputTokens: 900 },
    { name: "site copy", times: 1, schema: builderSiteCopyOutputSchema, system: SITE_COPY_SYSTEM_RULES, text: siteCopyRequestText(state, slots), maxOutputTokens: copyMaxTokens(slots.length) },
    {
      name: "product copy, 10 a call",
      times: Math.ceil(count / 10),
      schema: bulkCopyOutputSchema,
      system: BULK_COPY_RULES,
      text: `Products:\n${state.fileRows.slice(0, 10).map((r) => `${r.row}: ${r.name} | ${r.description}`).join("\n")}`,
      maxOutputTokens: 4000,
    },
    { name: "return policy", times: 1, schema: builderPolicyOutputSchema, system: POLICY_SYSTEM_RULES, text: policyRequestText(state.returns, "ar"), maxOutputTokens: 800 },
    { name: "last check", times: 1, schema: builderReviewOutputSchema, system: REVIEW_SYSTEM_RULES, text: reviewRequestText(state.fileRows.map((r) => r.name)), maxOutputTokens: 300 },
  ];
}

describe.skipIf(mode !== "size" && !(mode === "live" && loadKey()))("the cost of one setup", () => {
  it.each(["landing", "store"] as const)("%s", { timeout: 600_000 }, async (storeType) => {
    const { generateStructured } = await import("@workspace/ai");
    const table: Record<string, unknown>[] = [];
    let total = 0;
    for (const call of calls(storeType)) {
      if (mode === "size") {
        table.push({ call: call.name, times: call.times, systemChars: call.system.length, schemaChars: JSON.stringify(z.toJSONSchema(call.schema, { unrepresentable: "any" })).length, textChars: call.text.length });
        continue;
      }
      usage.rows.length = 0;
      await generateStructured({
        feature: "store_builder_cost_check",
        sellerId: "00000000-0000-4000-8000-000000000000",
        tier: "fast",
        schema: call.schema,
        system: call.system,
        content: [{ type: "text", text: call.text }],
        thinkingLevel: "minimal",
        maxOutputTokens: call.maxOutputTokens,
      });
      const rows = usage.rows as Row[];
      const cost = rows.reduce((sum, item) => sum + (item.costMicroUsd ?? 0), 0);
      total += cost * call.times;
      table.push({ call: call.name, times: call.times, in: rows.at(-1)?.inputTokens, out: rows.at(-1)?.outputTokens, usdEach: cost / 1e6, usd: (cost * call.times) / 1e6 });
    }
    console.table(table);
    if (mode === "live") {
      console.log(`${storeType}: $${(total / 1e6).toFixed(4)}`);
      expect(total).toBeGreaterThan(0);
    }
  });
});
