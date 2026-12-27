# Cart reminder apps: build plan

**Goal:** two paid App Center apps that remind customers of an unfinished checkout, on WhatsApp and by email.
**Spec:** [`2026-12-27-cart-reminder-apps-design.md`](../specs/2026-12-27-cart-reminder-apps-design.md).
**Rules that apply (CLAUDE.md):** 3, 5, 6, 7, 8, 10, 13, 14, 15, 19, 21, 22.
**Checks after each step:** typecheck, lint and tests of every package changed; database tests with `TEST_DATABASE_URL`.

- [x] **1. Data and rules.** Migration `0221_cart_reminders.sql`, schema and relations, `packages/lib/src/cart-reminders/cart-reminders.lib.ts`
      (settings schema, due time, limits, cost, sending hours) with tests.
- [x] **2. Apps and money.** Manifests, switches, install refused while off, `canPayStoreAppUsage`, ledger descriptions.
- [x] **3. WhatsApp.** Marketing template, `cart_reminder` event, second sender, STOP on it, marketing cost, charge on delivery.
- [x] **4. Email.** Email type and rule, sender, unsubscribe, charge after a send.
- [x] **5. Run.** Planner, backend route, cron route every 10 minutes, orders after a reminder.
- [x] **6. Storefront.** Cart link and restore, notice at checkout, guest email on the lead.
- [x] **7. Dashboard.** One settings screen for both apps, with results.
- [x] **8. Admin.** Cart reminders tab: switches, readiness, totals.
- [ ] **9. Docs and review.** docs/whatsapp.md, apps-platform.md, email-inventory.md, ROADMAP.md, migrations log, rule 6; full checks; browser check; diff review.

**Tests that matter most:** the same lead is never reminded twice for one attempt; no send after an order; delivered twice is charged once;
a limit reached mid-run stops the run; STOP on the reminder number keeps order messages; a cart link of another store restores nothing.
