# apps.tallaby.com, the app store — design (ROADMAP.md F-124, owner request 2026-12-03)

**Status:** built 2026-12-03, not deployed. The owner's request was specific, so the choices below were made without a round of questions; each is easy to change.

## Goal

One public place with every app that helps a seller's store, with apps.shopify.com as the reference. From an app's page, "Install" opens a pop-up that puts the app on one of the seller's stores.

**Not goals:** apps from outside developers, reviews, ratings, install counts, prices on the site.

**It fails if:** an app that isn't live is offered; an app is added to a store the seller didn't pick, or charged before its cost is shown; a page shows an invented rating or number.

## Approaches

| Where "Install" happens | Trade-off |
|---|---|
| **A pop-up window of the dashboard (chosen)** | The visitor stays on the app's page. Login, Google sign-in and sign-up work inside it, and the session never leaves the dashboard. |
| A dialog on the site that calls the dashboard | Looks smoother, but needs a cross-site API with the seller's session, and login can't happen in it. |
| A link to the dashboard | Simplest, and it is the fallback on phones and for blocked pop-ups. |

The site lives in `apps/marketing` under its own host, as docs. and themes. do, for the same reasons (`2026-12-03-theme-store-design.md`).

## The site

| Page | What it has |
|---|---|
| `/` | Headline, search, a product page with five apps shown where they appear; six goals with four apps each; categories; how to add an app |
| `/all` | Every app, search (Arabic, English, by what it does) and one category at a time, in the URL |
| `/categories/<id>` | One category, with its own title and text |
| `/<slug>` | Name, one button, what it does, what you get, where it works, payment methods, guide, more apps |

- **Which apps:** all manifests of `@workspace/apps`, shipping and payments included. Coming-soon ones are last and have no button; one that can be requested has "Request it". `HIDDEN` in `apps-catalog.ts` keeps an app off the site until it is live (WhatsApp order confirmation). Tallaby Pay follows its Admin switch.
- **No prices** (owner, 2026-11-05): the pop-up shows the cost before the seller confirms.
- **Button words** follow the app: Install, Connect, Use in my store (comes with every store), Request it.
- Arabic unprefixed, English under `/en`; own robots, sitemap, canonical and hreflang.

## The pop-up

`dashboard/apps/install?app=<slug>`, outside the `(main)` layout so it fits a small window.

1. Signed out → login, then back. No store yet → sign-up, then back. `afterSignupPath` accepts only the canonical link.
2. The seller's stores, with "Already added" and read-only ones marked. One is chosen only when there is no doubt. The selected-store cookie is never used.
3. The button depends on that store's own state (`installOffer`, from the App Center's `appPrimaryAction`): install, top up, connect, open, already added, ask for it.
4. Installing calls the App Center's `installApp` action with the explicit store id. The server checks the seller, the store, the app and the price again. A GET never changes anything.
5. "Added": open its settings (in a new tab, and the pop-up closes) or close.

## Later

Screenshots per app (manifests and page are ready), a Google container for the host, outside developers (`docs/apps-platform.md` §6).
