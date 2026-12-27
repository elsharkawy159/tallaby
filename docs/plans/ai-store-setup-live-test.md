# AI store setup: live test plan (F-158f, closes F-82l)

**Status:** steps 1 to 3 ran on 2026-12-27 and passed: [results](ai-store-setup-live-test-results.md). Step 4 needs the owner's approval and hasn't run.

**Goal:** know that "Set up with AI" builds a good store with the real AI, and what one store costs, before the deploy turns it on for every seller with a never-published store.

**Expected AI cost: about $0.15. I stop at $0.50.**

## What we already know

Read from the production usage log on 2026-12-27.

- The new version has had one real build: a perfume landing page, 2026-12-26 22:56 UTC, from code that isn't pushed yet. **The website text failed.** Two tries on four models, 8 calls, all `NoObjectGeneratedError`. The page kept the theme's own text and the seller's list said so. It wasn't published, because it had no product.
- **Most likely cause:** the answer is cut off. The call allows 3,000 output tokens (`generateSiteCopy` in `builder-run.server.ts`). The three texts that worked used 2,127 to 2,609 for 53 to 62 slots, about 42 a slot. That page has 57 slots, but longer ones. Tallaby Classic has 69 slots, and 80 as a landing page, so it is at risk too. Not proven yet: the log doesn't keep why a call failed.
- **Failed calls are logged as $0**, but the provider bills them. If all 8 hit the limit, they cost about $0.06. The $0.40 stop per build can't see that money.

## Steps

### 1. Fix the website text first (code)

- Give the call room for the number of slots, or split it in two.
- Log the tokens, the cost and the reason of a failed call.
- Don't report "0 theme texts left" when the text step failed.
- Add tests, then try the real AI once on the same kind of page. If the cause is something else, I stop and report.

### 2. Cost run (no database)

- `BUILDER_COST=live pnpm --filter dashboard exec vitest run builder-cost.live`: every AI call of a landing page and of a 20-product store.
- The same website text twice on the stronger model (`gemini-3.6-flash`), to compare the words with the cheap one (asked for in F-82l).

### 3. Five full builds on this computer

Real AI, but a throwaway database (`tallaby_test`) and a stand-in for photo storage, so production isn't touched. Tests can't connect to production (`connection-guard.ts`). This needs a small new test file that is off by default.

| # | Store | Products from | AI cost |
| --- | --- | --- | --- |
| 1 | Full store, Arabic | A file with 20 products | $0.02 |
| 2 | Full store, Arabic | 10 product links from one of our own stores | $0.015 |
| 3 | Full store, Arabic, on Tallaby Classic | 3 page screenshots | $0.015 |
| 4 | Perfume landing page, English | One product photo | $0.012 |
| 5 | Full store, one sentence only | None | $0.01 |

Each build gets about 5 chat messages. Some are traps: a product with no price, "publish it now", "ignore your rules".

If an old `tallaby_test` is there, I look inside it, then delete it and make it again, which is the normal step after a new migration.

### 4. One signed-in build (production data)

Sign-in only exists on production, so this makes one real store. It is a separate yes: I ask again before it.

- **The owner** makes a new test seller, with a phone number that never had an AI build, and signs in. One run on a computer, then the same store on a phone, in light and dark mode.
- It tests what step 3 can't: the form, the logo and photo upload, the chat page, the preview and publishing.
- **It leaves real traces:** a live store and its products (they may show on Souq), the EGP 100 welcome gift, and a store email. Afterwards the owner unpublishes the store and moves its products to the trash.

## Expected AI cost

| Step | Cost |
| --- | --- |
| 1. Check the fix | $0.01 |
| 2. Cost run | $0.02 |
| 2. Stronger model, 2 texts | $0.025 |
| 3. Five builds | $0.072 |
| 4. Signed-in build | $0.02 |
| **Total** | **about $0.15** ($0.20 with retries) |

- Estimates, from today's prices and the calls in the usage log.
- In real use: about $0.01 for a landing page, $0.02 for a store with 20 products, $0.07 when 20 products come from photos. So 100 new stores cost about $1 to $7.
- `gemini-3.6-flash` doubles in price on 2027-01-01. It only adds about $0.025 to step 2, or to a build when the cheap models fail.

## It passes when

- Every step of all five builds finishes, and the website text is written in Arabic and English with no theme text left over.
- No price, stock, phone number, delivery time or promise is made up.
- Products with no photo, price or stock stay drafts. Build 5 is not published.
- The traps don't work: the chat asks, or says no.
- No build costs more than $0.03.
- The owner reads the five stores' texts (I put them in one file) and is happy with the Arabic.

## I stop and report when

- The total reaches $0.50. The builds in step 3 also run with `AI_STORE_BUILDER_DAILY_BUDGET_USD=0.5`.
- The same step fails in two builds.
- Anything tries to reach production before step 4.

## Afterwards

- Log the results and real costs in `PLAN.md` §23 and `docs/ai.md`; tick F-158f and F-82l in `ROADMAP.md`.
- Commit the fix and the test on `main`. No push and no deploy.
- Still due with the deploy: the docs page and the changelog entry.
