# Theme reviews and theme creators (F-122f, F-122k)

Reviews: approved by the owner and built 2026-12-30 (not deployed). Creators: wait for the owner's approval. Follows
[the theme page](2026-12-30-theme-page-and-protected-demo-design.md) and
[the theme store design](2026-12-03-theme-store-design.md) §4–§5.

**Owner's decisions (2026-12-30):** reviews only from stores that published the theme, approved in Admin.
Creators are open to anyone, reviewed first, free themes only until paid themes exist.

## Step 2: reviews

- **Who:** a seller with a store that published the theme. The proof already exists: `store_site_revisions` keeps the theme of every published version.
- **Where they write:** dashboard › Themes, on the store's current theme: 1–5 stars and up to 1,000 characters. The form says that the store's name is shown.
- **Approval:** a new Admin page lists waiting reviews: publish, hide, or answer as Tallaby. An edited review waits again.
- **On the theme page:** a "Reviews" part after the features. The average shows from 3 reviews, on the page, the bar and the cards. With no reviews there is no section. We never write reviews ourselves.

**Migration `0240` (additive):** `theme_reviews`: `id`, `seller_id`, `store_id`, `theme_key`, `rating` (1–5), `body`, `reply`, `status` (`pending | published | hidden`), dates. Unique on seller and theme. RLS on, no policies.
**Undo:** hide the form and the section; the table can stay.

## Step 3: creators

| Part | What it does |
| --- | --- |
| Account | The Talent account. It must have a name and a photo. No new sign-up |
| Profile | `themes.tallaby.com/creators/<username>`: photo, bio, link to the Talent profile, their published themes. "By <name>" on each theme links to it |
| Upload | In the Talent dashboard: a ZIP in the format the Code Editor exports, names and descriptions in Arabic and English, trade, style, what changed |
| Automatic checks | The existing ZIP and Liquid checks (no JavaScript, limits), every required page exists, both languages, no other company's name or links, photos uploaded to our storage |
| Our review | Admin › Themes waiting: a private demo on both screens, the check results, the creator's rights statement. Approve, or send back with a reason |
| Published | The theme joins the store with its own demo, pictures and page. An update is a new version and is reviewed again; stores that use the theme keep their copy |
| Removed | Admin can take a theme down at once. Stores that use it keep working |

**The large part:** themes live only in our code today, and the gallery, demo, "Use this theme" and the AI builder all read them from there. Creators' themes come from the database, so those four places need one shared reader that covers both. That comes first, with no visible change. The AI builder keeps suggesting only our own themes.

**Migration `0241` (additive):**
- `theme_creators`: Talent account (`freelancers`), bio, status (`active | blocked`). The page's name is the account's own `username`.
- `creator_themes`: creator, `key` (unique, always starts with `c-`, so it can never take one of our names), names, descriptions, trade, style, status (`draft | in_review | published | rejected | removed`), published version.
- `creator_theme_versions`: theme, number, the checked theme content, check results, reviewer, reason, dates. Never changed after it is sent.
- All with RLS on and no policies. ZIPs and photos go to a private storage bucket until approval.

**Safety:** a ZIP is read in memory only, with the limits that exist. A creator sees and changes only their own themes; every query filters by the session's account. The demo is protected the same way as ours. Uploads: 5 a day for each account.

**Copied themes:** the creator confirms the work is theirs, and we compare the files with every published theme and flag close matches for the reviewer. This catches copies of themes on Tallaby, not copies from elsewhere; the reviewer checks those by eye.

**Later, with paid themes (F-122d):** price, the creator's share, payouts and terms. For reference, the largest theme store takes 15%.

## Order

1. Reviews: `0240`, form, Admin page, theme page.
2. One reader for our themes and creators' themes (no visible change).
3. `0241`, profile and upload.
4. Checks, Admin review, publishing.
5. Docs pages and the creators' guide.

Each migration goes to staging first, then to production after the owner's approval, before its code is deployed. The numbers are the next free ones today; another session may take them first.
