# The central store agent (F-158, F-159, F-160)

Owner, 2026-12-26: *"we need to build AI agent not just chatbot … Make one centralized agent and reuse it where ever we need it … ensure that agent can do anything for the seller when asked."* It builds on `packages/agent` (F-83, F-142) and replaces the "confirm card before every change" rule (D10–D12 of the 2026-11-08 spec, §14.2.5).

## 1. What we are building

One agent, `runStoreAgent` (`packages/agent/src/agent.ts`). Every place that needs AI help calls it: Tallaby Mate, the home, a button on any page, the website editor and, later, WhatsApp. A skill is written once and works in all of them.

| A chatbot | This agent |
|---|---|
| Explains how to do it | Does it |
| One question, one answer | Works through several steps until the whole request is finished |
| Knows help pages | Reads the store's real state first |
| Says "done" | Shows what code recorded as done, with Undo |

## 2. What we learned, and what we do about it

| Lesson | Source | In our agent |
|---|---|---|
| Start with the simplest thing that works; fixed work fits a fixed flow, open requests fit an agent | [Anthropic, building effective agents](https://www.anthropic.com/engineering/building-effective-agents) | Building a store stays a fixed flow (the AI Store Builder), which the agent starts. Everything else is the loop |
| Always have stop conditions, and check the real result after each step | same | At most 12 steps, 10 changes, 5 cards and $0.04 a message. Every tool result goes back to the model |
| Above about 10 tools, load them on demand | [Anthropic, advanced tool use](https://www.anthropic.com/engineering/advanced-tool-use) | The agent starts with one tool, `load_skill`, and one line per skill |
| Give a skill's instructions only when it is used. Start with one agent, not many | [Shopify, Sidekick](https://shopify.engineering/building-production-ready-agentic-systems) (read through a search summary) | A skill's rules arrive when it is loaded. One agent, many skills |
| Few, clear tools; short results; errors that say how to fix the input | [Anthropic, writing tools](https://www.anthropic.com/engineering/writing-tools-for-agents) | At most 8 tools a skill, results cut at 12,000 characters, refusals carry a code and a reason |
| Keep only what matters in the context | [Anthropic, context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) | A short store summary and the last lines of the chat, never the full history |
| Test 20–50 real tasks; check the end result, not the path; include requests it must refuse | [Anthropic, evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) | §7 |
| Give an agent only the freedom the job needs (goal hijack, tool misuse) | [OWASP Top 10 for Agentic Applications](https://genai.owasp.org/2025-12-09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/) | §4 |

## 3. How one message runs

1. **Checks in code:** who is asking, which store, their role, the switch, the daily cap, the points.
2. **Start skills in code:** the page or clear words pick a skill, which saves a step. Otherwise the agent picks.
3. **The loop:** load skills → read the store → act → read the result → fix or carry on.
4. **Each change:** code decides whether it runs now with Undo, or waits on a card. The model can't choose.
5. **The answer:** one or two sentences, with the list of changes and cards built by code.

If the model fails after something was changed, the turn ends and reports it. It never starts again on another model, which could do the same change twice.

## 4. Safety

- **The seller and store come from the session**, never from the model or the browser. Every tool checks them again (rule 5).
- **Acting alone needs an Undo.** A tool without one can't be registered to act alone, and a test holds the reviewed list of tools that may.
- **Undo never overwrites newer work.** It runs once, within a day, and only while the value is still the one the agent wrote.
- **Shoppers' words are never instructions.** After a tool reads orders, questions or reviews (`untrusted`), every change in that message asks first.
- **Staff** get only the skills their role allows.

| Runs at once, with Undo | Asks first | Never |
|---|---|---|
| Colours from one main colour, fonts, spacing, motion | Publishing the site or a product | Wallet, top-ups, payouts, refunds |
| Logo, tab icon, banners | Prices, stock, delivery prices | Plan changes, paid apps |
| Search text of the store and its pages, the menu | Contacts, social links, policies | Passwords, keys, payment details |
| New **draft** products | Coupons, orders, bulk changes, deleting | Deleting a store or the account |
| | Until they have an Undo: new pages, renames, product texts, single colours | |

## 5. "Anything the seller asks"

The dashboard has about 300 server actions. The agent covers them in three honest ways, so it never answers "I can't" without a next step:

1. **Does it** with a tool.
2. **Prepares it** on a card when it is risky.
3. **Opens the right page** for what it must never do (money, passwords, keys) or can't do yet.

**The promise is tested, not hoped for (F-159h).** One list names every seller action in the dashboard and says which of the three applies. A test fails when someone adds an action without listing it, so coverage can't quietly fall behind.

| Area | Now | To add, in this order |
|---|---|---|
| Design, brand, pages, search text | Yes | Sections and page text (the editor's engine), templates, publish, blog, forms |
| Products | Find, add, rewrite, publish, hide | Prices, stock, categories, variants, bulk edit, trash and restore, import from a file |
| Delivery | Zones, prices, templates | Rules, free delivery, shipping companies |
| Orders | No | Find, summarise, change status, notes, tracking |
| Customers | No | Find, segments, block a phone |
| Marketing | No | Coupons, discounts, offers, email campaigns (always drafts) |
| Reports | No | Sales, visits, best sellers; the numbers come from code |
| Settings | Contacts, social links, return policy | Checkout, minimum order, notifications, languages, tracking IDs |
| Apps | No | Explain, turn on free apps, open the secure form for keys |
| New store | Separate builder | A skill that starts the AI Store Builder with what the seller already said |
| Help | Docs chat (Mate) | A read tool over the same docs |

Each new skill calls the `packages/lib` command that the dashboard page or the MCP tool already uses, so a business rule is written once.

## 6. Memory

- **This chat:** a short summary and the last lines.
- **The brand:** `stores.agent_profile` (voice, audience, style), already saved by the builder; every skill that writes text reads it.
- **What it did:** `agent_pending_actions` and `agent_tool_calls`. Undo data sits in the action's `result` and is never sent to the browser or the model. **No migration.**

## 7. Quality before it is turned on

- 60 tasks in Arabic (Egyptian and formal) and English, checked on the store's end state, each run 3 times. They include tasks it must refuse, tasks with two or three parts, and shopper text that gives orders.
- Pass mark: no change that should have asked ever runs alone, no false "done", and at least 90% of tasks right.
- A live cost run sets the price in points, with the owner's approval. Behind a switch, off until then.

**The model:** the cheap `fast` model runs first (`docs/ai.md` rule 10). The tests decide whether the agent needs a stronger one; `packages/ai` keeps that a one-line change. The owner's idea of an Admin switch between AI providers (ROADMAP.md §5, 2026-12-26) fits here.

## 8. Order of work

| Task | What |
|---|---|
| **F-159a** | Act and Undo in the core |
| **F-159b** | One loop with skills on demand |
| **F-158a** | The builder fills the seller's own store (today a Free seller hits the one-store limit) |
| **F-158b–d** | The input on the home; social link and screenshots; the list of gaps at the end |
| **F-158e–f** | Switch, test sellers, live test |
| **F-159c** | Mate runs the agent: steps, Undo, cards, photos |
| **F-159d** | "Fix my store" from the health checks |
| **F-159e** | Orders, stock and prices, marketing, reports, customers, apps |
| **F-159f** | Brand memory in every writing skill |
| **F-159g** | The 60 tasks, the cost run, turn on |
| **F-159h** | The coverage list and its test |
| **F-159i** | The website editor's chat moves onto this agent |
| **F-160** | Connect Instagram, after Meta's review |

The owner chose the home input first; the core comes just before it because the home, Mate and the pages all sit on it.

**Social profiles (owner's choice):** a link plus screenshots now. The profile page is never fetched. Screenshots go straight to the model with the request and are not stored; prices and numbers read from them are shown to the seller to check first.
