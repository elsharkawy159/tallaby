# Put partners.tallaby.com live

`apps/partners` (Tallaby Partners, ROADMAP.md F-202a) is an app of its own with its own image. Do this once, in this order. **Every step waits for the owner's word.**

The order matters. Nobody new can join until the last step, the `partners_open` switch. Until then sellers keep today's **Affiliate program** page and its withdrawals.

| Part | Steps | Can you go back? |
|---|---|---|
| Database, first half | 1 to 3 | Yes |
| The site | 4 to 8 | Yes |
| Database, second half | 9 and 10 | **No old version of any app from here on.** Fix forward |
| Test and open | 11 to 13 | The switch can be turned off. Everything else: fix forward |

## Before you start

- **The 20 % program (F-37i) goes live first, or in the same push.** On 2026-12-30 it wasn't live: the site still paid EGP 100 per seller. It is code only, with no migration and no switch, so the push in step 5 brings it by itself. With it come Pro at EGP 1,199 and the smallest top-up at EGP 300. Its changelog entry is due the same day. From that push, sellers earn 20 % on each payment.
- **The push carries everything on `main`, not only Partners.** Look at "Not yet on production" in `CLAUDE.md` rule 6 and run every migration marked "before its code" first. On 2026-12-30 these were `0232` to `0240`, `0242`, `0244` and `0245`. `0241` isn't written.
- **A second admin.** Nobody can decide on their own partner account. If you are a partner yourself, another person needs the role `admin` or `super_admin` in Admin (the permission is `canManageUsers`; a moderator doesn't have it). Without one, your own ID check and withdrawals stay waiting.
- **Read the terms on `/join`.** They are a summary written for this site.

## 1. Open a terminal for the database

In Git Bash:

```bash
cd /c/dev/tallaby/packages/db/migrations
export PATH="/c/Program Files/PostgreSQL/19/bin:$PATH"
read -rsp "Database address: " PROD; echo
```

Paste the address from Supabase › Connect › **Session pooler** (port 5432), with the password. It isn't shown and isn't saved. Keep this window open until the last step, or do this again.

```bash
psql "$PROD" -Atc "SELECT count(*) FROM sellers"
```

You see: the number of sellers. **If not:** the address or password is wrong. Run the `read` line again.

## 2. Rehearse `0242`

Save the sums of today, then run the file and undo it:

```bash
psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-before-0242.txt
psql "$PROD" -v ON_ERROR_STOP=1 -At -c "\timing on" -c "BEGIN" -f 0242_partners.sql \
  -c "SELECT 'links left: ' || count(*) FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.contype = 'f' AND c.confrelid = 'public.sellers'::regclass AND a.attname IN ('referrer_seller_id', 'referred_by_seller_id')" \
  -c "ROLLBACK"; echo "exit $?"
psql "$PROD" -Atc "SELECT coalesce(to_regclass('public.partners')::text, 'nothing changed')"
```

You see: `links left: 0`, `ROLLBACK`, `exit 0`, then `nothing changed`. While it runs, payments and sign-ups wait for it, so choose a quiet hour.

**If it stops,** nothing was changed. Read the message:

| Message | Do |
|---|---|
| `the tables stayed busy for 30 seconds` | Run it again |
| `not one transaction, nothing was changed` | A part of the command is missing. Copy it whole |
| `reserved subdomain already in use` | A store has the address `partner` or `partners`. Agree a new address with its seller first |
| `a referrer still links to sellers (…)` | Stop and ask Claude. It names a foreign key this file doesn't know |

## 3. Run `0242`

**Before any deploy of its code:** every read of commissions needs its columns. The code live today keeps working with it.

```bash
psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-before-0242.txt
psql "$PROD" -1 -v ON_ERROR_STOP=1 -f 0242_partners.sql; echo "exit $?"
psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-after-0242.txt
diff ~/partners-before-0242.txt ~/partners-after-0242.txt && echo "sums equal"
psql "$PROD" -Atc "SELECT count(*) || ' partners, name reserved: ' || is_reserved_subdomain('partners') FROM partners"
```

You see: `exit 0`, `sums equal`, and one partner for each seller who has a referral code or brought a seller.

**If `diff` shows a line:** somebody paid or signed up in those seconds, or something is wrong. Look at that one partner in Admin before going on. The columns are partner, sign-ups, earned, cancelled, paid, asked for.

**Never run `0242` again after `0244`** (Careers). It would put back the shorter list of reserved names, and a store could take the address `careers`. If it happened, run `0244` again: it puts the name back.

`0244` may run before or after `0243`. Both orders end the same (checked 2026-12-30).

**Undo:** the "Rollback" list at the top of the file, only while the old code runs.

## 4. Supabase

Authentication › URL Configuration › Redirect URLs › add `https://partners.tallaby.com/**`. Without it, the links in emails and Google sign-in open the wrong site. Google itself needs no change.

**Undo:** remove the line.

## 5. Push

One push of `main`. The `partners-image` workflow builds `ghcr.io/elsharkawy159/tallaby-partners:main` with the dashboard's three public values, so there are no new ones to add. Its redeploy step is skipped until step 7.

You see: every image workflow green in GitHub › Actions, and `test` too.

**The worker may not deploy by itself.** It sends the partner emails and adds missed commissions. If the variable `COOLIFY_WORKER_APP_UUID` isn't in GitHub, run the **worker-image** workflow by hand and redeploy `tallaby-worker` in Coolify.

**If a workflow is red:** the old version of that app keeps running, and works. Fix it and push again. Don't go to step 9 until all are green.

**Undo:** redeploy the previous image of an app in Coolify (`:sha-…`). Safe until step 10.

## 6. Coolify, right after the image is built

New app `tallaby-partners` in the "Tallaby" project, from the image above, port 3000. Copy the network and restart settings of `tallaby-dashboard`.

**Environment** (runtime), all with the same values as `tallaby-dashboard` (`REDIS_CACHE_URL` is `{{project.REDIS_CACHE_URL}}`):

| Name | Without it, or with a wrong value |
|---|---|
| `DATABASE_URL` | No page after sign-in opens, and `/api/health` answers 503 |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Nobody can sign in |
| `NEXT_PUBLIC_ROOT_DOMAIN` = `tallaby.com` | Links in emails and Google sign-in go to the wrong address, and sellers aren't signed in already |
| `REVALIDATE_SECRET` | Nobody can close their account, and a partner types their payout account again each time. It must be the dashboard's value |
| `BACKEND_API_URL`, `INTERNAL_API_SECRET` | The closing code is never emailed, so nobody can close their account |
| `REDIS_CACHE_URL` | The limits on sign-in tries are counted by each server alone, and start again at each deploy |
| `TRUST_CLOUDFLARE_HEADERS` = `1` | Visitors are counted under Cloudflare's address, so strangers share one limit and get "too many attempts" |

**Never set `HOSTNAME`.** The image sets `0.0.0.0`. With `127.0.0.1`, `localhost` or `[::1]`, every Arabic page redirects to itself forever, while English pages and `/robots.txt` still work.

The site needs no `SUPABASE_SERVICE_ROLE_KEY`. The backend and the worker need nothing new.

**Healthcheck:** type Container command, `node /app/healthcheck.mjs`, interval 5, timeout 5, retries 24, start period 10, then **Enable**. It asks `/robots.txt` and one Arabic page, `/login`.

**Domain, last:** `https://partners.tallaby.com`, once the storefront runs the new code: it must know that `partners` is not a store's name. The `*` record in Cloudflare already points here. Until the domain is set, the address opens the storefront.

You see: the app is "healthy", `https://partners.tallaby.com/api/health` answers `{"ok":true}`, and `https://partners.tallaby.com/login` opens in Arabic.

**If `/login` says "too many redirects":** remove `HOSTNAME` from the environment and redeploy.

**Undo:** remove the domain. The address opens the storefront again.

## 7. GitHub

Settings › Secrets and variables › Actions:

- variable `COOLIFY_PARTNERS_APP_UUID`: the app's id in Coolify
- secret `COOLIFY_PARTNERS_DEPLOY_TOKEN`: a Coolify token with Deploy + Read

From then on every push that touches the app redeploys it. Then turn on the two partners lines in `.github/workflows/uptime.yml`.

You see: run `partners-image` by hand once. Its last deploy step is green.

**Undo:** delete the variable. The deploy step is skipped again.

## 8. Check that every app runs the new code

In Coolify, open each app › **Terminal** and run:

```bash
echo $DEPLOY_ID
```

Do it for `tallaby-storefront`, `tallaby-marketing`, `tallaby-dashboard`, `tallaby-admin`, `tallaby-backend`, `tallaby-worker` and `tallaby-partners`.

You see: a commit id. It must be the pushed commit, or a later one. Compare with `git log origin/main --format="%H %s"`. In each app's Deployments page the last one must be "Finished", with no older container still running.

**If one is older:** redeploy it and look again. Don't go on: after step 10 the old code gives a seller a link with no partner row behind it, and the database refuses a sign-up through that link.

## 9. Rehearse `0243`

```bash
psql "$PROD" -v ON_ERROR_STOP=1 -At -c "\timing on" -c "BEGIN" -f 0243_partners_links.sql -c "ROLLBACK"; echo "exit $?"
```

You see: `ROLLBACK` and `exit 0`. In our test with 50,000 sellers and 20,000 commissions it took about 1 second. Sellers' pages wait for that long.

**If it stops,** nothing was changed:

| Message | Do |
|---|---|
| `the tables stayed busy for 30 seconds` | Run it again |
| `rows have a referrer with no partner row` or `referral code that is not their partner row's` | Stop. Send the message to Claude: it names the partners. Don't edit rows by hand |

## 10. Run `0243`

Only after step 8, and before `partners_open`.

```bash
psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-before-0243.txt
psql "$PROD" -1 -v ON_ERROR_STOP=1 -f 0243_partners_links.sql; echo "exit $?"
psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-after-0243.txt
diff ~/partners-before-0243.txt ~/partners-after-0243.txt && echo "sums equal"
psql "$PROD" -Atc "SELECT count(*) || ' new links' FROM pg_constraint WHERE conname LIKE '%\_partner\_fkey'"
```

You see: `exit 0`, `sums equal`, `3 new links`. From now on the worker adds missed commissions once a day, for payments made after this moment.

**From here, never put an older version of any app back.** Fix the problem in new code. If an old version must run again, first do the "Rollback" list at the top of `0243`, part 2 of `0242` included, and only while `partners_open` has never been on.

## 11. Test on the real site

`partners_open` is still off, so a new person can sign up but not join: "joining opens soon" is right. A seller can join.

1. **Sign up** with a new email. The confirmation email arrives, and its link opens partners.tallaby.com.
2. **Google sign-in.** Never tried before this day: it can't be tested on our computers.
3. **Password reset.** The link opens partners.tallaby.com, and the new password works.
4. **A seller:** open partners.tallaby.com while signed in to the dashboard. Accept the terms. The merchants and earnings match **Affiliate program** in the dashboard.
5. **The closing code:** with a test seller who earned nothing, Settings › close the account. The code arrives by email. Finish it. In **Admin › Partners**, open that partner and reopen the account.
6. Try all of it once on a phone, in Arabic and in English.
7. **Admin › Partners:** the four tabs open for an admin. A moderator now sees only the list of partners, not withdrawals or ID checks.

**If sign-in fails:** check step 4 of this page, then the two Supabase values. **If no code arrives:** check `BACKEND_API_URL`, `INTERNAL_API_SECRET` and `REVALIDATE_SECRET`.

## 12. Opening day: the pages first

Update these in Arabic and English, and deploy them before the switch:

- **Help pages** (docs.tallaby.com): `settings/affiliate-program`, `settings/delete-account` and `dashboard-tour`. Then `pnpm --filter @workspace/lib docs:bundle`.
- **tallaby.com/affiliates** and **tallaby.com/delete-account**. Today they say you need a seller account.
- **The program's terms** (on `/affiliates`). Add:
  - anyone can join, with no store
  - money goes only to an account in the partner's own name
  - we check an ID before the first withdrawal
  - what happens to a suspended and to a closed account
  - closing gives up the balance, and a withdrawal refused after closing is lost
- **The privacy page:** the ID details we keep, and what happens to payout details when an account closes.
- **The changelog entry** (`changelog-entry` skill).

Before the switch, **pay or refuse the withdrawals that are already waiting** in Admin › Partners › Withdrawal requests. They were asked for with no ID check, so "Checked name" is empty: compare the account holder's name with the seller's by hand.

## 13. Open it

```bash
psql "$PROD" -c "INSERT INTO platform_switches (key, enabled, changed_at) VALUES ('partners_open', true, now()) ON CONFLICT (key) DO UPDATE SET enabled = true, changed_at = now()"
```

You see: `INSERT 0 1`. Pages can take up to a minute to follow; money actions follow at once.

- partners.tallaby.com shows "Join", and search engines may list it.
- **Affiliate program** in the dashboard becomes a short card that leads there.
- Every withdrawal needs a checked ID and an account in the same name.

Then join with the test email of step 11, open a new store through its link, and check that the merchant shows on the partner's page and that the email arrives.

**Undo:**

```bash
psql "$PROD" -c "UPDATE platform_switches SET enabled = false, changed_at = now() WHERE key = 'partners_open'"
```

Nobody new can join, the dashboard's old page is back, and withdrawals ask for no ID. Partners who already joined keep their account and their money. Don't go back further than this: the money of partners with no store can't be linked to a seller.

## Every day after

- **Never type an ID number or an account number into a refusal reason.** The partner reads that text on the site and by email.
- **Never reopen a closed partner by hand in SQL.** Use Admin › Partners. It writes the record that later sums need.
- **Never delete a row from `partners`.** Suspend or close the account.
- An admin who is also a partner can't decide on their own account. Another admin does it.
