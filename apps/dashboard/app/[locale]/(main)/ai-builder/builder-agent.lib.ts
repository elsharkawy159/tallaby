import { z } from "zod";
import { formatPhone, toLatinDigits } from "@workspace/store-sections/social";
import { BUILDER_LIMITS, type BuilderState } from "./builder.dto";
import { industryIsConfident, numbersInText, rankIndustries, readSocialLinks, verifiedContact } from "./builder.lib";
import { colorFromText, patchFileRow, stylesOf } from "./builder-intake.lib";
import { currentRound, nextCard } from "./builder-questions.lib";
import { DATA_RULE, sellerInput } from "./builder-prompts.lib";

/**
 * The setup agent (ROADMAP.md F-158i): what the seller types while the store is
 * being set up is a request, not a form field. The agent answers in its own
 * words, changes any answer they gave through the actions below, and asks a
 * question when it needs one.
 *
 * It only ever proposes actions. Code checks each one and does it, or refuses
 * it with a reason the agent reads before it answers: a price, stock count,
 * day or phone must be a number the seller wrote, a name must be in their
 * words, and nothing here builds or publishes (that is the seller's button).
 * Pure, so each rule has a test.
 */

export const AGENT_LIMITS = {
  /** Questions of its own in one setup. The cards ask the rest. */
  questions: 4,
  options: 4,
  actions: 12,
  reply: 400,
  /** The seller's last messages whose numbers and names count as theirs. */
  history: 6,
  facts: 8,
  factChars: 300,
  products: 15,
} as const;

export const AGENT_ACTIONS = [
  "set_name",
  "set_type",
  "set_field",
  "set_color",
  "set_style",
  "change_design",
  "set_delivery",
  "set_returns",
  "set_whatsapp",
  "add_link",
  "add_product",
  "set_price",
  "set_stock",
  "remove_product",
] as const;
type AgentAction = (typeof AGENT_ACTIONS)[number];

// Flat and nullable, no enums: Gemini structured output has a complexity limit (docs/ai.md).
export const setupAgentOutputSchema = z.object({
  // Asked every time, not an action: the cheap model said "noted" and forgot the action.
  fact: z.boolean().describe("true when the message tells shoppers something about the product, what it is made of, its quality, its story or its customers. false for a request, a question, a price, or a claim they aren't sure of."),
  actions: z
    .array(
      z.object({
        do: z.string().describe("The action's name, from the list."),
        target: z.string().nullable().describe("The product it is about, as #number from the state, or 'all'. Else null."),
        text: z.string().nullable().describe("The action's word or name. Else null."),
        amount: z.number().nullable().describe("A price in pounds or a number of days, only if the seller wrote it. Else null."),
        stock: z.number().nullable().describe("How many are available, only if the seller wrote it. Else null."),
      }),
    )
    .describe("What to change, in order. Empty when nothing changes."),
  reply: z.string().describe("One or two short sentences to the seller, in their language and dialect."),
  question: z.string().nullable().describe("One short question, only if the answer would change the store. Else null."),
  options: z.array(z.string()).describe("Up to 4 short answers to tap for that question. Empty when it needs their own words."),
});
export type SetupAgentOutput = z.output<typeof setupAgentOutputSchema>;

export const SETUP_AGENT_RULES = `You are Tallaby's (طلبي) store setup agent. You set up one seller's online store in Egypt with them, in a chat beside their store's preview. You act; you don't explain how to use a dashboard.
- ${DATA_RULE} The seller's message is a request about their store: do what it asks with the actions.
- Do everything they ask in one go. When it is clear, act and say what you changed. Never ask permission for a change they asked for.
- Never invent a price, stock count, phone, name, link or fact about a product. Ask for it.
- Say only what the actions do. Nothing is live yet: only the seller's "Build and publish" button builds the store. If they ask to build or publish, tell them to press it.
- If they ask for something no action does, say so in a few words and say when it can be done: after the store is built, from the website editor or the dashboard.
- Question: at most one. Never ask what one of YOUR LAST MESSAGES asked, in any words: if they didn't answer, they don't want to. Ask only what would make the store or its text better and isn't in the state: what makes the product special, what it is made of, who it is for. Never ask what ON SCREEN already asks. None when QUESTIONS LEFT is 0.
- reply, question and options: in the language the seller writes. English gets English. Arabic gets their dialect, speaking to them in the masculine. Plain words, no greeting, no emojis, no markdown, no lists.

ACTIONS
- set_name text: the store's name, as they wrote it.
- set_type text: "store" (many products) or "landing" (a page for one product).
- set_field text: what the store sells, in plain English, 1 to 4 words.
- set_color text: one English colour word, or the hex they wrote.
- set_style text: English style words (luxury, modern, warm, minimal, playful, classic).
- change_design: show other designs to choose from.
- set_delivery amount: one price for all Egypt. Or text: "default" (Tallaby's rates for every governorate) or "cairo_giza", only when they deliver nowhere else. The place they ship from is a fact, not where they deliver.
- set_returns amount: days to return or exchange. Or text "none".
- set_whatsapp text: the number customers message.
- add_link text: a link to their page.
- add_product text (its name), amount (its price), stock.
- set_price target, amount. set_stock target, stock, or text "unlimited".
- remove_product target.

FACT
- fact true keeps their message for the store's text. Say you noted something only when fact is true.
- A claim they aren't sure of, or want only because it sells, is not a fact: tell them the store says only what is true, and ask what they are sure of.`;

/** "I'm not sure" or "say it if it sells": not a fact for the store's text, whatever the model thinks. */
const UNSURE = /مش (متأكد|متاكد|واثق)|لو (ده|دا|كده|هو) \S*(بيع|ساعد)|not (really |quite )?sure|if (you think|it (helps|sells)|that (helps|sells))/i;
/** A discount in the store's text would promise what checkout doesn't give. */
const DISCOUNT = /خصم|تخفيض|discount|[%٪]\s*off|coupon|كوبون/i;
/** Delivery to Cairo and Giza and nowhere else. "We ship from Cairo" is not that. */
const ONLY_THERE = /(cairo|قاهر)[\s\S]*(giza|جيز)|(giza|جيز)[\s\S]*(cairo|قاهر)|\bonly\b|فقط|(^|\s)بس(?=$|[\s.,،!])/i;

const cut = (value: string | null | undefined, max: number) => (value ?? "").replace(/<[^>]*>/g, " ").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
const squash = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

/** What the seller typed, last first; answers picked on a card are codes, not words. */
const typedMessages = (state: BuilderState) =>
  state.messages.flatMap((message) => (message.role === "seller" && !/^(card|chip):/.test(message.text) ? [message.text] : [])).reverse();

// ── What the agent reads ────────────────────────────────────────────────────

type ProductLine = { name: string; price: number | null; stock: number | null; unlimited: boolean };

/** Every product of the build in the order it is numbered for the agent: the file's rows, then the typed ones. */
function productLines(state: BuilderState): ProductLine[] {
  return [
    ...state.fileRows.map((row) => ({ name: row.name, price: row.price === null ? null : row.price / 100, stock: row.stock, unlimited: row.unlimited })),
    ...state.products.map(({ name, price, stock, unlimited }) => ({ name, price, stock, unlimited })),
  ];
}

const deliveryText = (shipping: BuilderState["shipping"]) =>
  !shipping || shipping.mode === "skip" ? "not set" : shipping.mode === "text" ? shipping.text.slice(0, 120) : shipping.template === "egypt_flat" ? `${shipping.price} for all Egypt` : shipping.template;

const returnsText = (returns: BuilderState["returns"]) =>
  !returns || returns.kind === "skip" ? "not set" : returns.kind === "days" ? `${returns.days} days` : returns.kind === "none" ? "none" : returns.text.slice(0, 120);

/** The language of the seller's own words, newest first: the cheap model answers English in Arabic unless told. */
function answerIn(texts: readonly (string | null)[]): string {
  const words = texts.find((text) => /\p{L}/u.test(text ?? ""));
  if (!words) return "";
  return /\p{Script=Arabic}/u.test(words) ? "ANSWER IN: Arabic, the seller's dialect" : "ANSWER IN: English (Arabic if these are Arabic words in Latin letters)";
}

export function setupAgentText(state: BuilderState, input: { text: string | null; refused?: readonly string[] }): string {
  const lines = productLines(state);
  const products = lines.slice(0, AGENT_LIMITS.products).map((p, i) => `#${i + 1} ${p.name.slice(0, 60)} | price ${p.price ?? "missing"} | stock ${p.unlimited ? "unlimited" : (p.stock ?? "missing")}`);
  const card = nextCard(state);
  const said = state.messages.flatMap((message) => (message.role === "assistant" && "text" in message ? [`- ${message.text.slice(0, AGENT_LIMITS.reply)}`] : [])).slice(-3);
  return [
    `STATE
Type: ${state.storeType}
Name: ${state.name ?? "missing"}
Sells: ${state.tradeHint ?? state.industryId ?? "unknown"}
Colour: ${state.primaryColor ?? "the design's own"}
Style: ${state.styles.join(", ") || "not said"}
Delivery: ${deliveryText(state.shipping)}
Returns: ${returnsText(state.returns)}
Products (${lines.length}):
${products.join("\n") || "none"}`,
    `ON SCREEN (the seller is asked these already): ${currentRound(state) === "summary" ? "the summary, with the Build and publish button" : card.questions.map((q) => q.id).join(", ")}`,
    `QUESTIONS LEFT: ${Math.max(0, AGENT_LIMITS.questions - state.agentQuestions)}`,
    sellerInput(`What they said about the store: ${state.about ?? ""}\n${state.facts.join("\n")}`, 1200),
    said.length ? `YOUR LAST MESSAGES:\n${said.join("\n")}` : "",
    input.text === null
      ? "The seller has just sent the setup form. In one sentence, say what you understood you are building. Then ask your most useful question, if there is one. Change nothing."
      : `THE SELLER'S MESSAGE:\n${sellerInput(input.text, BUILDER_LIMITS.textMax)}`,
    input.refused?.length ? `YOUR LAST TRY: these actions were refused and nothing changed for them:\n${input.refused.join("\n")}\nFix them or ask the seller for what is missing. The others are done: don't repeat them.` : "",
    answerIn([input.text, ...typedMessages(state), state.about]),
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ── What it does ────────────────────────────────────────────────────────────

type Applied = { state: BuilderState } | { refused: string };

/** The design is picked again only when code picked it: a design the seller chose stays. */
const repickDesign = (state: BuilderState): BuilderState => (state.templateKey && !state.autoDesign ? state : { ...state, templateKey: null, shortlist: [], templatesShown: [] });

function applyOne(state: BuilderState, action: SetupAgentOutput["actions"][number], said: { now: string; recent: string; newId: () => string }): Applied {
  const text = cut(action.text, 200);
  const numbers = numbersInText(said.recent);
  const theirs = (value: number | null) => value !== null && numbers.includes(value);
  const NOT_THEIRS = "that number isn't in the seller's words; ask for it";
  const price = action.amount !== null && action.amount > 0 && action.amount <= 1_000_000 && theirs(action.amount) ? action.amount : null;
  const stock = action.stock !== null && Number.isInteger(action.stock) && action.stock >= 0 && theirs(action.stock) ? action.stock : null;

  /** The products a target means, as indexes in the numbered list. */
  const total = state.fileRows.length + state.products.length;
  const targets = (): number[] => {
    if (action.target?.trim().toLowerCase() === "all") return Array.from({ length: total }, (_, i) => i);
    const index = Number(toLatinDigits(action.target ?? "").replace(/^#/, "")) - 1;
    return Number.isInteger(index) && index >= 0 && index < total ? [index] : [];
  };
  const files = state.fileRows.length;
  const NO_PRODUCT = "no such product; use its #number or 'all'";

  switch (action.do as AgentAction) {
    case "set_name":
      return text.length >= 2 && text.length <= 80 && squash(said.recent).includes(squash(text)) ? { state: { ...state, name: text } } : { refused: "the name must be the one the seller wrote" };
    case "set_type":
      if (text !== "store" && text !== "landing") return { refused: "text must be store or landing" };
      return { state: { ...repickDesign(state), storeType: text } };
    case "set_field": {
      const ranked = rankIndustries(text);
      if (!text || !industryIsConfident(ranked)) return { refused: "unclear what the store sells; ask" };
      return { state: { ...repickDesign(state), industryId: ranked[0]!.id, tradeHint: text.slice(0, 40) } };
    }
    case "set_color": {
      const color = colorFromText(said.now, text || null);
      return color ? { state: { ...state, primaryColor: color, colorDone: true } } : { refused: "not a colour word or a hex the seller wrote" };
    }
    case "set_style": {
      const styles = stylesOf([text]).slice(0, 2);
      return styles.length ? { state: { ...repickDesign(state), styles, styleDone: true } } : { refused: "use the listed style words" };
    }
    case "change_design":
      return state.templateKey ? { state: { ...state, templateKey: null, autoDesign: false } } : { refused: "the designs are on screen already" };
    case "set_delivery": {
      if (text === "default") return { state: { ...state, shipping: { mode: "template", template: "tallaby_rates" } } };
      if (text === "cairo_giza" && !ONLY_THERE.test(said.now)) return { refused: "they didn't say they deliver only there" };
      if (text === "cairo_giza") return { state: { ...state, shipping: { mode: "template", template: "cairo_giza" } } };
      const free = action.amount === 0 && /مجان|ببلاش|free/i.test(said.now);
      if (!free && (price === null || price > 10_000)) return { refused: NOT_THEIRS };
      return { state: { ...state, shipping: { mode: "template", template: "egypt_flat", price: free ? 0 : price! } } };
    }
    case "set_returns": {
      if (text === "none") return { state: { ...state, returns: { kind: "none" } } };
      const days = action.amount;
      return days !== null && Number.isInteger(days) && days >= 1 && days <= 90 && theirs(days) ? { state: { ...state, returns: { kind: "days", days } } } : { refused: NOT_THEIRS };
    }
    case "set_whatsapp": {
      const { contact } = verifiedContact({ phone: null, whatsapp: text, email: null, socialLinks: [] }, said.recent);
      // "The same as my phone": the number they signed up with.
      const same = !contact.whatsapp && state.contact.phone && formatPhone(text) === state.contact.phone ? state.contact.phone : null;
      const whatsapp = contact.whatsapp ?? same;
      return whatsapp ? { state: { ...state, contact: { ...state.contact, whatsapp } } } : { refused: "that number isn't in the seller's words; ask for it" };
    }
    case "add_link": {
      const links = readSocialLinks(said.now).filter((link) => !state.social.some((own) => own.platform === link.platform && own.value === link.value));
      if (!links.length) return { refused: "no page link in the seller's message" };
      return { state: { ...state, social: [...state.social.filter((own) => !links.some((link) => link.platform === own.platform)), ...links], socialDone: true } };
    }
    case "add_product": {
      if (text.length < 2 || text.length > 120 || !squash(said.recent).includes(squash(text))) return { refused: "the product's name must be the seller's own words" };
      if (state.products.length >= BUILDER_LIMITS.products) return { refused: "no more products fit here; more can be added after the build" };
      if (productLines(state).some((line) => squash(line.name) === squash(text))) return { refused: "that product is there already" };
      if (action.amount !== null && price === null) return { refused: NOT_THEIRS };
      const product = { id: said.newId(), name: text, details: "", price, compareAtPrice: null, stock, unlimited: false, photos: [] };
      return { state: { ...state, products: [...state.products, product], productsChoice: state.productsChoice === "none" ? "type" : (state.productsChoice ?? "type"), productsDone: false } };
    }
    case "set_price":
    case "set_stock": {
      const picked = new Set(targets());
      if (!picked.size) return { refused: NO_PRODUCT };
      const unlimited = action.do === "set_stock" && text === "unlimited";
      if (action.do === "set_price" ? price === null : stock === null && !unlimited) return { refused: NOT_THEIRS };
      const patch = action.do === "set_price" ? { price } : unlimited ? { unlimited: true } : { stock };
      return {
        state: {
          ...state,
          // The seller said it, so a price read from a screenshot is checked now.
          fileRows: state.fileRows.map((row, i) => (picked.has(i) ? { ...(patchFileRow(row, patch) ?? row), ...(action.do === "set_price" && { check: undefined }) } : row)),
          products: state.products.map((product, i) => (picked.has(files + i) ? { ...product, ...patch, ...("stock" in patch ? { unlimited: false } : unlimited ? { stock: null } : {}), ...(action.do === "set_price" && { compareAtPrice: null }) } : product)),
        },
      };
    }
    case "remove_product": {
      const picked = new Set(targets());
      if (!picked.size) return { refused: NO_PRODUCT };
      const next = { ...state, fileRows: state.fileRows.filter((_, i) => !picked.has(i)), products: state.products.filter((_, i) => !picked.has(files + i)) };
      // None left: how to add products is asked again.
      return { state: next.fileRows.length || next.products.length ? next : { ...next, productsChoice: null, productsDone: false, fileSummary: null } };
    }
    default:
      return { refused: "no such action" };
  }
}

/** Keeps the seller's own message as a fact for the store's text, never the model's words. */
function keepFact(state: BuilderState, text: string): Applied {
  if (UNSURE.test(text)) return { refused: "they aren't sure it is true, so the store can't say it; tell them, and ask what they are sure of" };
  if (DISCOUNT.test(text)) return { refused: "a discount isn't a fact: they make it in the dashboard after the store is built" };
  const fact = cut(text, AGENT_LIMITS.factChars);
  if (fact.length < 3 || state.facts.includes(fact)) return { state };
  return { state: { ...state, facts: [...state.facts, fact].slice(-AGENT_LIMITS.facts) } };
}

/** Does the agent's actions in order, then keeps the message if it is a fact. A refused one changes nothing and says why. */
export function applyAgentActions(state: BuilderState, { actions, fact }: Pick<SetupAgentOutput, "actions" | "fact">, text: string, newId: () => string): { state: BuilderState; refused: string[] } {
  const recent = [text, ...typedMessages(state)].slice(0, AGENT_LIMITS.history).join("\n");
  // "#2" means the product the agent saw: removals go last, from the end, so no number moves under a later action.
  const removals = actions.filter((action) => action.do === "remove_product").sort((a, b) => Number(b.target?.replace("#", "")) - Number(a.target?.replace("#", "")));
  let next = state;
  const refused: string[] = [];
  for (const action of [...actions.filter((action) => action.do !== "remove_product"), ...removals].slice(0, AGENT_LIMITS.actions)) {
    const result = applyOne(next, action, { now: text, recent, newId });
    if ("refused" in result) refused.push(`- ${cut(action.do, 30)}${action.target ? ` ${cut(action.target, 20)}` : ""}: ${result.refused}`);
    else next = result.state;
  }
  if (fact) {
    const kept = keepFact(next, text);
    if ("refused" in kept) refused.push(`- fact: ${kept.refused}`);
    else next = kept.state;
  }
  return { state: next, refused };
}

const wordsOf = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

/** The same question again, maybe in slightly other words: most of its words were in an earlier message of the agent. */
function askedBefore(state: BuilderState, question: string): boolean {
  const words = [...wordsOf(question)];
  return state.messages.some((message) => {
    if (message.role !== "assistant" || !("text" in message)) return false;
    const before = wordsOf(message.text);
    return words.filter((word) => before.has(word)).length > words.length / 2;
  });
}

/** The agent's words as a chat message. Null when it said nothing. A question past the limit is dropped, and one asked before unless it is `needed` (a change was refused). */
export function agentMessage(state: BuilderState, output: SetupAgentOutput, needed = false): { state: BuilderState } | null {
  const reply = cut(output.reply, AGENT_LIMITS.reply);
  const question = cut(output.question, 200);
  const asks = state.agentQuestions < AGENT_LIMITS.questions && (needed || !askedBefore(state, question)) ? question : "";
  // Some models ask in the reply too: only the question itself is asked, once.
  const body = question ? reply.replace(/[^.!?؟]*[?؟]/g, "").trim() || (asks ? "" : reply) : reply;
  const text = [body, asks].filter(Boolean).join(" ");
  if (!text) return null;
  const options = asks ? [...new Set(output.options.map((option) => cut(option, 60)).filter(Boolean))].slice(0, AGENT_LIMITS.options) : [];
  return {
    state: {
      ...state,
      agentQuestions: state.agentQuestions + (asks ? 1 : 0),
      messages: [...state.messages, { role: "assistant" as const, text, ...(options.length > 1 && { options }) }].slice(-200),
    },
  };
}
