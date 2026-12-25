/**
 * One-off (owner request, 2026-12-25): put the Kotshena theme
 * (`packages/store-sections/src/templates/kotshena`, made for this store) on
 * the store `aw-store`, with the seller's own words, and publish it.
 *
 * Uses the functions Admin uses: `applyStoreTemplate` (drafts only, recorded
 * in `template_installs` with the drafts it replaced, so the theme change can
 * be undone from Admin or the dashboard), `saveStorePageDraft` /
 * `saveStoreChrome` for the copy, then `publishStoreSite`.
 *
 * The seller sells couples' question games as PDF files and has one product,
 * so his home is: the card hero, his newest game as one wide panel, a grid of
 * his other games (hidden until he adds a second one), the deck, and how a
 * file arrives. The category sections wait until he has more than one.
 *
 * Dry run by default (validates the content, writes nothing). `--apply` saves
 * the drafts; `--publish` publishes them and purges the storefront cache.
 *
 * Usage (from packages/lib):
 *   npx tsx --env-file=../../apps/dashboard/.env scripts/aw-store-kotshena-2026-12-25.ts [--apply] [--publish]
 */
import { and, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { storePages, stores } from "@workspace/db/schema";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { validatePageContent, type SectionInstance } from "@workspace/store-sections/config";
import { contentOverrideKeys, storeSectionRegistry } from "@workspace/store-sections/render";
import { kitSections } from "../../store-sections/src/templates/kit/compose";
import { productsFeature } from "../../store-sections/src/templates/kit/sections/products-feature";
import { productsGrid } from "../../store-sections/src/templates/kit/sections/products-grid";
import { steps } from "../../store-sections/src/templates/kit/sections/steps";
import { deck } from "../../store-sections/src/templates/kotshena/sections/deck";
import { cardHero } from "../../store-sections/src/templates/kotshena/sections/hero";
import { publishStoreSite, saveStoreChrome, saveStorePageDraft } from "../src/store-sites/server";
import { applyStoreTemplate } from "../src/store-sites/templates.server";
import { starterFormInput } from "../src/store-forms/starter-forms.lib";

const apply = process.argv.includes("--apply");
const publish = process.argv.includes("--publish");
const SUBDOMAIN = "aw-store";
const ALLOWED = storeSectionRegistry.allowedSections();
const L = (ar: string, en: string) => ({ ar, en });

// ── His words: light Egyptian Arabic, as in his own product text ─────────────

const place = kitSections("kotshena");
const MOTION = { motion_entrance: "blur" };
const card = (ar: string, en: string) => ({ type: "card", settings: { text: L(ar, en), label: L("", "") } });

const HOME: SectionInstance[] = [
  place("hero", cardHero(), {
    heading: L("قرّبوا من بعض بسؤال", "Get closer, one question at a time"),
    line: L("ألعاب أسئلة للكابلز بصيغة PDF. افتحوا اللعبة، اختاروا كارت، وابدأوا الكلام.", "Question games for couples, in PDF. Open the game, pick a card and start talking."),
    button: L("شوف الألعاب", "See the games"),
    link: "/products",
    card_text: L("إيه أول حاجة لفتت نظرك فيّا؟", "What did you first notice about me?"),
    tone: "brand",
  }),
  place("feature", productsFeature(), {
    heading: L("أحدث لعبة", "The newest game"),
    line: L("ملف تحمّلوه وتلعبوا في أي مكان.", "A file you download and play anywhere."),
    layout: "deal",
    photo_ratio: "stage",
    featured: { source: "newest", limit: 1 },
    ...MOTION,
  }),
  place("products", productsGrid(), {
    heading: L("ألعاب تانية", "More games"),
    card_style: "framed",
    photo_ratio: "stage",
    items: { source: "newest", offset: 1, limit: 8 },
    link: "/products",
    ...MOTION,
  }),
  place(
    "deck",
    deck(),
    {
      heading: L("جرّبوا كارت", "Try a card"),
      line: L("اقلب أي كارت واسأل اللي جنبك.", "Turn any card and ask the person beside you."),
      tone: "accent",
      // One category today: its links come back when he has more.
      categories: [],
      ...MOTION,
    },
    [
      card("إيه أحلى ذكرى لينا سوا؟", "What is our best memory together?"),
      card("لو هنسافر بكرة، نروح فين؟", "If we left tomorrow, where would we go?"),
      card("إيه أكتر حاجة بتضحّكنا؟", "What makes us laugh the most?"),
      card("إيه الحاجة اللي نفسك تجرّبها معايا؟", "What do you want to try with me?"),
    ],
  ),
  place("steps", steps(), {
    heading: L("اللعبة بتوصلك إزاي؟", "How do you get the game?"),
    title_1: L("اختار اللعبة", "Choose a game"),
    line_1: L("ادخل على صفحتها وضيفها للسلة.", "Open its page and add it to the cart."),
    title_2: L("ادفع أونلاين", "Pay online"),
    line_2: L("بوسائل الدفع المتاحة في صفحة الطلب.", "With the methods shown at checkout."),
    title_3: L("استلم اللينك", "Get the link"),
    line_3: L("بعد تأكيد الدفع هيوصلك لينك التحميل على الإيميل.", "Once payment is confirmed, the download link comes by email."),
    title_4: L("ابدأوا اللعب", "Start playing"),
    line_4: L("حمّل الملف وافتحه من تليفونك.", "Download the file and open it on your phone."),
    ...MOTION,
  }),
];

/** Copy the theme wrote for a wider shop (planners, e-books), replaced by what he sells. */
const CHROME = {
  header: { announcement: L("ألعاب رقمية للكابلز بصيغة PDF", "Digital games for couples, in PDF"), show_account: false, show_language: false },
  footer: { about: L("ألعاب أسئلة رقمية تقرّبكم من بعض.", "Digital question games that bring you closer."), show_account: true, show_payments: false },
};
const PAGES: Record<string, Record<string, unknown>> = {
  about: {
    heading: L("ألعاب بتقرّب الناس من بعض", "Games that bring people closer"),
    line: L("كل سؤال بيفتح كلام جديد.", "Every question opens a new conversation."),
    text: L(
      "بنقدّم ألعاب أسئلة رقمية للكابلز، بصيغة PDF تفتحوها من التليفون.\nافتحوا اللعبة، اختاروا سؤال، واسمعوا بعض.",
      "We offer digital question games for couples, as PDF files you open on your phone.\nOpen the game, pick a question and listen to each other.",
    ),
  },
  contact: { line: L("اسألنا عن أي لعبة.", "Ask us about any game.") },
};

type CodeProps = { schema: { settings: { id?: string }[] }; settings: Record<string, unknown> };
/** The section with these settings written into its code element; throws on a setting it does not have. */
function withSettings(section: SectionInstance, values: Record<string, unknown>): SectionInstance {
  const next = structuredClone(section);
  const props = next.componentTree![0]!.children[0]!.props as unknown as CodeProps;
  for (const [id, value] of Object.entries(values)) {
    if (!props.schema.settings.some((def) => def.id === id)) throw new Error(`${section.id} has no setting "${id}"`);
    props.settings[id] = value;
  }
  return next;
}

async function main() {
  const [store] = await db.select().from(stores).where(eq(stores.subdomain, SUBDOMAIN)).limit(1);
  if (!store) throw new Error("Store not found.");
  const { id: storeId, sellerId } = store;
  console.log(`${store.name} (${storeId}), site ${store.siteStatus}, template ${store.templateKey}`);

  const checked = validatePageContent({ schemaVersion: 1, sections: HOME }, { allowedSections: ALLOWED, serverChecks: CODE_SERVER_CHECKS });
  if (!checked.success) throw new Error(`Home is not valid: ${JSON.stringify(checked.issues).slice(0, 800)}`);
  console.log(`home: ${HOME.length} sections, valid`);

  // A second run only saves the copy again, so the recorded undo still brings back his first design.
  if (apply && store.templateKey !== "kotshena") {
    const applied = await applyStoreTemplate(sellerId, storeId, "kotshena", sellerId, {
      allowedSections: ALLOWED,
      overrideKeys: contentOverrideKeys(storeSectionRegistry),
      formInput: async (kind, locale) => starterFormInput(kind, locale),
    });
    console.log("apply", JSON.stringify(applied));
    if (!applied.success) throw new Error("Apply failed.");
  }
  if (apply) {
    const pages = await db.select().from(storePages).where(eq(storePages.storeId, storeId));
    for (const page of pages) {
      const draft = page.draftContent as { sections: SectionInstance[] };
      let content: unknown = null;
      if (page.isHome) content = { ...draft, sections: HOME };
      else if (PAGES[page.slug]) content = { ...draft, sections: draft.sections.map((s, i) => (i === 0 ? withSettings(s, PAGES[page.slug]!) : s)) };
      if (!content) continue;
      const saved = await saveStorePageDraft(sellerId, storeId, page.id, content, page.draftVersion, { allowedSections: ALLOWED });
      console.log("page", page.slug, JSON.stringify(saved).slice(0, 300));
      if (!saved.success) throw new Error("Page save failed.");
    }
    for (const part of ["header", "footer"] as const) {
      const [row] = await db.select().from(stores).where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId)));
      const instance = (part === "header" ? row!.sharedHeader : row!.sharedFooter) as SectionInstance;
      const saved = await saveStoreChrome(sellerId, storeId, part, withSettings(instance, CHROME[part]), row!.chromeVersion, { allowedSections: ALLOWED });
      console.log(part, JSON.stringify(saved).slice(0, 300));
      if (!saved.success) throw new Error(`${part} save failed.`);
    }
  }

  if (publish) {
    const result = await publishStoreSite(sellerId, storeId, sellerId, {
      allowedSections: ALLOWED,
      requireTemplateChoice: true,
      requireActiveProductOnFirstPublish: true,
      refuseWhenBillingOffline: true,
    });
    console.log("publish", JSON.stringify(result).slice(0, 600));
    if (!result.success) throw new Error("Publish failed.");
    const secret = process.env.REVALIDATE_SECRET;
    const res = secret
      ? await fetch(`https://${SUBDOMAIN}.mytallaby.com/api/revalidate`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-revalidate-secret": secret },
          body: JSON.stringify({ tags: [`store:site:${sellerId}:${storeId}`, `seller:subdomain:${SUBDOMAIN}`, `store:catalog:${sellerId}:${storeId}`], paths: [], from: "backend", ts: Date.now() }),
        })
      : null;
    console.log("purge", res?.status ?? "skipped: no secret");
  }
  if (!apply && !publish) console.log("Dry run: nothing was written.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
