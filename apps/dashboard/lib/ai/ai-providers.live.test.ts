/**
 * Live check that every AI choice (Admin › AI usage) answers Tallaby's real
 * prompts and schemas, with tokens, cost and time (docs/ai.md rule 12). Skipped
 * by default: it costs a few cents and calls the real models only with
 * `AI_PROVIDERS_LIVE=1`. Keys come from the environment, else
 * `apps/dashboard/.env` (never printed). The database is faked, so nothing is
 * written. Run it after changing a schema, a model or the AI SDK:
 *
 *   AI_PROVIDERS_LIVE=1 pnpm --filter dashboard exec vitest run ai-providers.live
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { z } from "zod";

type Row = { model: string; status: string; errorCode: string | null; inputTokens: number | null; outputTokens: number | null; costMicroUsd: number; latencyMs: number }
const usage = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("@workspace/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/db")>()),
  db: { insert: () => ({ values: async (row: unknown) => void usage.rows.push(row) }) },
}));

function loadKey(name: string): boolean {
  if (process.env[name]?.trim()) return true;
  try {
    const file = readFileSync(path.resolve(__dirname, "../../.env"), "utf8");
    const value = new RegExp(`^${name}=(.*)$`, "m").exec(file)?.[1]?.trim().replace(/^["']|["']$/g, "");
    if (value) process.env[name] = value;
    return Boolean(value);
  } catch {
    return false;
  }
}

const enabled = process.env.AI_PROVIDERS_LIVE === "1" && loadKey("GOOGLE_GENERATIVE_AI_API_KEY") && loadKey("ANTHROPIC_API_KEY");

type Sample = { name: string; schema: z.ZodType; system: string; text: string }

async function samples(): Promise<Sample[]> {
  const autofill = await import("@workspace/lib/products/autofill");
  const bulk = await import("@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.dto");
  const bulkRules = await import("@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file-prompt.lib");
  const zones = await import("@/app/[locale]/(main)/stores/[storeId]/shipping/ai/ai-zones.dto");
  const zonesRules = await import("@/app/[locale]/(main)/stores/[storeId]/shipping/ai/ai-zones.lib");
  const seo = await import("@/app/[locale]/(main)/stores/[storeId]/website/seo/ai/ai-seo.dto");
  const seoRules = await import("@/app/[locale]/(main)/stores/[storeId]/website/seo/ai/ai-seo.lib");
  const mate = await import("@/lib/mate/mate.dto");
  const mateRules = await import("@/lib/mate/mate-prompt.lib");
  const builder = await import("@/app/[locale]/(main)/ai-builder/builder.dto");
  const builderRules = await import("@/app/[locale]/(main)/ai-builder/builder-prompts.lib");
  const builderAgent = await import("@/app/[locale]/(main)/ai-builder/builder-agent.lib");
  const edit = await import("@/app/[locale]/(builder)/stores/[storeId]/editor/ai/server/edit-with-ai.lib");
  const translate = await import("@workspace/lib/store-sites/ai-translate");

  const product = "عباية كريب سودا مطرزة يدوي، مقاسات من M لـ XXL، السعر 850 جنيه، متوفر 20 قطعة، غسيل بارد";
  const shop = "عايز متجر لبيع العبايات والطرح في القاهرة، اسمه «هدوم مريم»، الاستبدال خلال 14 يوم والشحن 50 جنيه";
  return [
    {
      name: "autofill",
      schema: autofill.productAutofillOutputSchema,
      system: autofill.AUTOFILL_SYSTEM_RULES,
      text: autofill.autofillRequestText({ text: product, images: [], imageCount: 0, hasPdf: false } as never, { today: "2026-12-26", storeCategories: ["عبايات", "طرح"] }),
    },
    { name: "bulk copy", schema: bulk.bulkCopyOutputSchema, system: bulkRules.BULK_COPY_RULES, text: `Products:\n0: ${product}\n1: كوباية سيراميك 350 مل` },
    { name: "bulk map", schema: bulk.columnMappingOutputSchema, system: bulkRules.BULK_MAP_RULES, text: "Columns:\n0: البتاع | عباية | طرحة\n1: بكام | 850 | 120\n2: فاضل كام | 20 | 5" },
    { name: "bulk pdf", schema: bulk.pdfRowsOutputSchema, system: bulkRules.BULK_PDF_RULES, text: "Page 1:\nعباية كريب 850 جنيه\nطرحة شيفون 120 جنيه" },
    { name: "zones", schema: zones.aiZonesOutputSchema, system: zonesRules.AI_ZONES_SYSTEM_RULES, text: "القاهرة والجيزة 50 جنيه في يومين، وإسكندرية 70 جنيه، والصعيد 100" },
    { name: "seo", schema: seo.aiSeoOutputSchema, system: seoRules.AI_SEO_SYSTEM_RULES, text: "Page: home. Store: هدوم مريم, abayas and scarves in Cairo." },
    { name: "mate", schema: mate.mateOutputSchema, system: mateRules.MATE_SYSTEM_RULES, text: "Question: ازاي اضيف منتج؟\nPages:\n[1] Add a product: open Products, press Add product, fill the name and price, then Save." },
    { name: "builder intake", schema: builder.builderIntakeOutputSchema, system: builderRules.INTAKE_SYSTEM_RULES, text: shop },
    { name: "builder agent", schema: builderAgent.setupAgentOutputSchema, system: builderAgent.SETUP_AGENT_RULES, text: builderAgent.setupAgentText(builder.parseBuilderState({}), { text: shop }) },
    { name: "builder brief", schema: builder.builderBriefOutputSchema, system: builderRules.BRIEF_SYSTEM_RULES, text: shop },
    { name: "builder copy", schema: builder.builderSiteCopyOutputSchema, system: builderRules.SITE_COPY_SYSTEM_RULES, text: shop },
    { name: "builder policy", schema: builder.builderPolicyOutputSchema, system: builderRules.POLICY_SYSTEM_RULES, text: shop },
    { name: "builder review", schema: builder.builderReviewOutputSchema, system: builderRules.REVIEW_SYSTEM_RULES, text: "0: عبايه مطرزة يدوى\n1: Hand embroiderd abaya" },
    { name: "edit router", schema: edit.editWithAiRouterSchema, system: edit.EDIT_WITH_AI_ROUTER_SYSTEM, text: "Request: خلي العنوان أكبر وضيف قسم أسئلة شائعة" },
    { name: "edit advice", schema: edit.editWithAiAdviceSchema, system: edit.EDIT_WITH_AI_ADVICE_SYSTEM, text: "Question: ازاي ازود المبيعات؟" },
    { name: "translate", schema: translate.siteTranslateOutputSchema, system: String(translate.SITE_TRANSLATE_SYSTEM_RULES), text: 'Translate from ar to en:\n{"1":"تشكيلة الشتاء وصلت","2":"تسوق الآن"}' },
  ];
}

const HERO = {
  id: "s-hero",
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [
    {
      id: "n-root",
      type: "section" as const,
      props: {},
      children: [
        { id: "n-title", type: "heading" as const, props: { text: "تشكيلة الشتاء وصلت", level: "h1", translations: { en: { text: "The winter collection is here" } } }, children: [] },
        { id: "n-cta", type: "button" as const, props: { label: "تسوق الآن", href: "/products", translations: { en: { label: "Shop now" } } }, children: [] },
      ],
    },
  ],
};

const ROUNDS = 6;

const FIRST_MODEL = { gemini: "gemini-3.1-flash-lite", claude_haiku: "claude-haiku-5-5", claude_sonnet: "claude-sonnet-5-6" } as const;

describe.skipIf(!enabled)("every AI choice on the real prompts", () => {
  it("answers with the chosen model", { timeout: 1_800_000 }, async () => {
    const { AI_CHOICES, generateStructured } = await import("@workspace/ai");
    const engine = await import("@workspace/store-sections/agent-server");
    const sellerId = "00000000-0000-4000-8000-000000000000";
    const report: Array<Record<string, unknown>> = [];
    const missed: string[] = [];

    for (const choice of AI_CHOICES) {
      process.env.AI_CHOICE = choice;
      const measure = async (name: string, run: () => Promise<{ modelId: string; answer: unknown }>) => {
        usage.rows.length = 0;
        let modelId = "none";
        let answer: unknown = null;
        try {
          ;({ modelId, answer } = await run());
        } catch (error) {
          answer = error instanceof Error ? error.message.slice(0, 300) : "failed";
        }
        const rows = usage.rows as Row[];
        const sum = (key: "inputTokens" | "outputTokens" | "costMicroUsd" | "latencyMs") => rows.reduce((total, row) => total + (row[key] ?? 0), 0);
        const errors = rows.filter((row) => row.status === "error").map((row) => `${row.model}:${row.errorCode}`);
        report.push({ choice, name, modelId, in: sum("inputTokens"), out: sum("outputTokens"), microUsd: sum("costMicroUsd"), ms: sum("latencyMs"), errors, answer });
        if (modelId !== FIRST_MODEL[choice]) missed.push(`${choice} ${name}: ${modelId} ${errors.join(",")}`);
      };

      const all = await samples();
      for (const sample of [...all, ...Array<Sample>(ROUNDS - 1).fill(all[0]!)]) {
        await measure(sample.name, async () => {
          const { object, modelId } = await generateStructured({
            feature: "live_check",
            sellerId,
            tier: "fast",
            schema: sample.schema,
            system: sample.system,
            content: [{ type: "text", text: sample.text }],
            thinkingLevel: "minimal",
          });
          return { modelId, answer: object };
        });
      }

      // The two biggest schemas, a few times each: they are where a model slips.
      for (const message of [...Array<string>(ROUNDS).fill("ضيف قسم أسئلة شائعة عن الشحن فيه 4 أسئلة"), "make this title bigger and red on mobile"]) {
        await measure(`editor: ${message}`, async () => {
          let modelId = "none";
          const result = await engine.runEditorAgentTurn(
            {
              message,
              uiLocale: "ar",
              contentLocale: "ar",
              target: { kind: "page", sectionId: HERO.id },
              section: HERO,
              outline: [{ id: HERO.id, name: "Hero", kind: "tree" }],
              history: [],
              store: { name: "Dafa Wear", defaultLocale: "ar", locales: ["ar", "en"], colors: { primary: "#145163", accent: "#f5b700" }, typography: { headingFont: "Cairo", bodyFont: "Cairo" } },
              allowCode: true,
              content: engine.buildAgentContent({ target: { kind: "page", sectionId: HERO.id }, section: HERO, outlineIds: [HERO.id] })!,
              maxModelCalls: 2,
            },
            {
              callModel: async ({ system, text }) => {
                const answer = await generateStructured({
                  feature: "live_check",
                  sellerId,
                  tier: "fast",
                  schema: engine.editorAgentModelOutputSchema,
                  system,
                  content: [{ type: "text", text }],
                  thinkingLevel: "minimal",
                  maxOutputTokens: 12_000,
                });
                modelId = answer.modelId;
                return answer.object;
              },
            },
          );
          return { modelId, answer: { reply: result.reply, applied: result.applied.map((a) => a.op.op), rejected: result.rejected.map((r) => r.code) } };
        });
      }
    }
    delete process.env.AI_CHOICE;

    if (process.env.AI_PROVIDERS_OUT) writeFileSync(process.env.AI_PROVIDERS_OUT, JSON.stringify(report, null, 2));
    console.log(report.map((r) => `${r.choice} | ${r.name} | ${r.modelId} | ${r.in}/${r.out} | $${(Number(r.microUsd) / 1e6).toFixed(5)} | ${r.ms} ms | ${(r.errors as string[]).join(",")}`).join("\n"));
    expect(missed).toEqual([]);
  });
});
