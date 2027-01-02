# Put partners.tallaby.com live

`apps/partners` (Tallaby Partners, ROADMAP.md F-202a) is an app of its own with its own image. Do this once, in this order. **Every step waits for the owner's word.**

The order matters. Nobody new can join until the last step, the `partners_open` switch. Until then sellers keep today's **Affiliate program** page and its withdrawals.

| Part | Steps | Can you go back? |
|---|---|---|
| Database, first half | 1 to 3 | Yes |
| The site | 4 to 8 | Yes |
| Database, second half | 9 and 10 | **No old version of any app from here on.** Fix forward |
| Test and open | 11 to 14 | The switch can be turned off. Everything else: fix forward |

**Done on production 2027-01-02:** steps 1 to 4. `0232` to `0266` without `0243` are applied (commission sums equal, 141 partners; 38 merchants paid before, none can be credited), all 1,283 new columns, checks, indexes, functions and triggers equal the tested copy, admin@tallaby.com has `sales.compensation`, `TOP_UP_TEST_ACCOUNTS` is on the four apps, and Supabase and Cloudflare are as step 5 asks. The `INVITE_…` values are not set yet, so invites of merchants wait.

**Pushed 2027-01-02 (`c918106a4`):** step 5 is done, and storefront, marketing, dashboard, admin, backend and worker run it (step 8 for these six). **Step 6 is done the same day:** `tallaby-partners` (`suxkrhefo1uiwmitvwzbhmys`) is healthy at `https://partners.tallaby.com`; only sellers can join until step 13. **Steps 8 to 10 are done the same day:** `0243` is applied, 141 partners, sums equal, 3 links. **Opened to everyone the same day (step 13).** Left: step 7 (until then, press Redeploy on it after each `partners-image` build), and the owner's checks of step 11. **Do "The page that an invited merchant opens" before setting the `INVITE_…` values:** until they are set no invite of a merchant is sent, so nobody opens that page.

## Before you start

- **The 20 % program (F-37i) goes live first, or in the same push.** Its code has been on GitHub's `main` since 2027-01-01; if the live sites don't run it yet, the push in step 5 brings it. It is code only, with no migration and no switch. With it come Pro at EGP 1,199 and the smallest top-up at EGP 300. Its changelog entry is due the same day. From that push, sellers earn 20 % on each payment.
- **The push carries everything on `main`, not only Partners.** So every migration waiting in `CLAUDE.md` rule 6, "Not yet on production", goes to the database first, but **not now and not in one go**. The order is `0232` to `0240` (step 1), `0242` (steps 2 and 3), `0244` and every later Careers migration, then `0247` for the sales team, `0248` for where merchants come from, `0249` for their first payments, `0250` for the invitations of employees, `0251` for the invites of merchants, `0252` for their emails, `0253` for what an employee notes about a merchant, `0254` for link visits and the permission to be contacted, `0255` to `0257` and `0259` for other features, `0258`, `0260` to `0263`, `0265` and `0266` for the leads of the sales team, and `0264` for a partner's own commission (end of step 3), the push (step 5), and `0243` last (steps 9 and 10). Don't run any of them outside its step.
- **On the day, that list in `CLAUDE.md` wins over this page.** This page knows the migrations up to `0266`. If the list holds a number this page doesn't place, stop and ask Claude where it goes.
- **A second admin.** Nobody can decide on their own partner account. If you are a partner yourself, another person needs the role `admin` or `super_admin` in Admin (the permission is `canManageUsers`; a moderator doesn't have it). Without one, your own ID check and withdrawals stay waiting. The same holds for the sales team: an admin can't give a merchant to themself or to anybody in a team they manage. A lead they can give to one person in that team, but not to themself and not to the team as a whole. They decide nothing about a merchant they have an interest in. So at least one admin should be no partner, no employee and no manager there.
- **Read the terms on `/join`.** They are a summary written for this site.

- **Rehearsed on 2027-01-02, on this computer only.** On a local copy with the tables production has (not its data: 3,000 made-up sellers, 801 commissions, 20 withdrawals), every box of steps 1 to 3, the last check before the push, and steps 9 and 10 gave the answers written here. Sums were equal to the piastre, writes of the old code in between were kept, and a second run of every file but `0242` changed no sum. Each step's own rehearsal on production is still needed.

**The short way (2027-01-02):** one script does the database boxes of steps 1 to 3, in this order: it rehearses, runs and checks each group, and stops at the first problem. Running it again skips what is done. In Git Bash:

```bash
bash packages/db/scripts/release-0232-0266.sh
```

It ends with `ALL DONE`. Then go on with [Resend](#resend-for-the-invites-of-merchants) at the end of step 3. Prefer it to the boxes below: some of these files set `lock_timeout` for the whole connection, which Supabase's pooler can hand to the live apps, and the script keeps that inside each transaction.

## 1. Open a terminal, then run `0232` to `0240`

Every database step is done in this one window, in Git Bash. Copy each grey box whole.

```bash
cd /c/dev/tallaby/packages/db/migrations
export PATH="/c/Program Files/PostgreSQL/19/bin:$PATH"
read -rsp "Database address: " PROD; echo
```

Paste the address from Supabase › Connect › **Session pooler** (port 5432), with the password, and press Enter. It isn't shown and isn't saved. If you close the window or the connection drops, do this box again, then the step you were in from its first box. Running those boxes twice is harmless. Only step 3 is different: it says there what to do.

```bash
psql "$PROD" -Atc "SELECT count(*) FROM sellers"
```

You see: the number of sellers. **If not:** the address or password is wrong. Do the first box again.

Now the older waiting migrations. Compare the names with the list in `CLAUDE.md` rule 6. If one of them isn't in that list any more, it is already on production: take its name out of this box before you paste it. If none is left, go to step 2.

```bash
EARLIER="0232_order_delivery_method.sql 0233_plan_periods_and_billing_details.sql 0234_staff_switches.sql 0235_store_expenses.sql 0236_email_campaign_design.sql 0237_store_affiliates.sql 0238_theme_files.sql 0239_supplier_products.sql 0240_theme_reviews.sql"
```

Rehearse them. This runs them all, then undoes them:

```bash
REHEARSED_EARLIER=no
if [ -z "$EARLIER" ]; then echo "STOP: do the box above first"
else
  (echo "BEGIN;"; sed -E '/^(BEGIN|COMMIT);/d' $EARLIER; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_EARLIER=yes
  echo "rehearsal ok: $REHEARSED_EARLIER"
fi
```

You see: `rehearsal ok: yes`. Lines with `NOTICE` are normal, here and in every step. Then run them:

```bash
if [ "$REHEARSED_EARLIER" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else for f in $EARLIER; do psql "$PROD" -q -v ON_ERROR_STOP=1 -f "$f" && echo "$f done" || { echo "STOP at $f"; break; }; done; fi
```

You see: one `done` line for each file. The code live today works with all of them.

**If you see `rehearsal ok: no` or `STOP at`:** with `lock timeout` in the message, paste the same box again; running a file twice is fine. With anything else, send the message to Claude and don't go on.

**Undo:** none needed. The code live today ignores what they add.

## 2. Rehearse `0242`

This saves the sums of today, runs the file and undoes it:

```bash
REHEARSED_0242=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.theme_reviews') IS NOT NULL")" != t ]; then echo "STOP: finish step 1 first"
elif [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.partners') IS NULL")" != t ]; then echo "STOP: 0242 is already on this database. Never run it again. Go to 'Then the Careers migrations' in step 3"
else
  psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-rehearsal.txt &&
  psql "$PROD" -v ON_ERROR_STOP=1 -At -c "\timing on" -c "BEGIN" -f 0242_partners.sql \
    -c "SELECT 'links left: ' || count(*) FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey) WHERE c.contype = 'f' AND c.confrelid = 'public.sellers'::regclass AND a.attname IN ('referrer_seller_id', 'referred_by_seller_id')" \
    -c "ROLLBACK" &&
  REHEARSED_0242=yes
  psql "$PROD" -Atc "SELECT coalesce(to_regclass('public.partners')::text, 'nothing changed')"
  echo "rehearsal ok: $REHEARSED_0242"
fi
```

You see: `links left: 0`, `ROLLBACK`, `nothing changed`, and last `rehearsal ok: yes`. While it runs, payments and sign-ups wait for it, so choose a quiet hour.

**If you see `rehearsal ok: no`,** nothing was changed. Read the message above it, and don't go to step 3:

| Message | Do |
|---|---|
| `the tables stayed busy for 30 seconds` | Run it again |
| `not one transaction, nothing was changed` | A part of the command is missing. Copy it whole |
| `reserved subdomain already in use` | A store has the address `partner` or `partners`. Agree a new address with its seller first |
| `a referrer still links to sellers (…)` | Stop and ask Claude. It names a foreign key this file doesn't know |

## 3. Run `0242`, then the Careers migrations

**Never run `0242` again after `0244`** (Careers). It would put back the shorter list of reserved names, and a store could take the address `careers`. The box below checks this and stops by itself, so don't run the file in any other way.

**Before any deploy of its code:** every read of commissions needs its columns. The code live today keeps working with it.

```bash
if [ "$REHEARSED_0242" != yes ]; then echo "STOP: do step 2 first, in this window"
elif [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.partners') IS NULL")" != t ]; then echo "STOP: 0242 is already on this database. Never run it again. Go to 'Then the Careers migrations'"
else
  psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-before-0242.txt &&
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0242_partners.sql && echo "0242 done" &&
  psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-after-0242.txt &&
  diff ~/partners-before-0242.txt ~/partners-after-0242.txt && echo "sums equal"
  psql "$PROD" -Atc "SELECT count(*) || ' partners' FROM partners"
fi
```

You see: `0242 done`, `sums equal`, and one partner for each seller who has a referral code or brought a seller.

**If there is no `0242 done`:** nothing was changed. Use the table in step 2.

**If the connection dropped or the window closed here,** the screen can't tell you whether `0242` went through. Do the first box of step 1 again, then this one. It only looks:

```bash
FOUND=$(psql "$PROD" -Atc "SELECT to_regclass('public.partners') IS NOT NULL")
if [ "$FOUND" = f ]; then echo "0242 did not go through, nothing was changed. Do step 2 again"
elif [ "$FOUND" != t ]; then echo "STOP: no connection. Do the first box of step 1 again, then this one"
elif [ ! -s ~/partners-before-0242.txt ]; then echo "STOP: the sums from before are missing. Ask Claude"
else
  psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-after-0242.txt &&
  diff ~/partners-before-0242.txt ~/partners-after-0242.txt && echo "0242 went through, sums equal"
fi
```

You see: `0242 went through, sums equal`. Go on with the Careers migrations below.

**If there is no `sums equal`:** the lines above it are the partners whose sums differ. Somebody paid or signed up in those seconds, or something is wrong. Look at them in Admin before going on. The columns are partner, sign-ups, earned, cancelled, paid, asked for.

### Then the Careers migrations

Right after `0242`, and before the push: `0244` and every later Careers migration listed in `CLAUDE.md` rule 6.

```bash
CAREERS=$(git ls-files '02*_careers*.sql'); echo "$CAREERS"
```

You see: their file names, `0244_careers.sql` first. **They must be the same Careers numbers as in the list in `CLAUDE.md`.** If not, stop and ask Claude. Rehearse them, then run them:

```bash
REHEARSED_CAREERS=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.partners') IS NOT NULL")" != t ]; then echo "STOP: run 0242 first"
elif [ -z "$CAREERS" ]; then echo "STOP: do the box above first"
else
  (echo "BEGIN;"; sed -E '/^(BEGIN|COMMIT);/d' $CAREERS; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_CAREERS=yes
  echo "rehearsal ok: $REHEARSED_CAREERS"
fi
```

```bash
if [ "$REHEARSED_CAREERS" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else for f in $CAREERS; do psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f "$f" && echo "$f done" || { echo "STOP at $f"; break; }; done; fi
```

You see: `rehearsal ok: yes`, then one `done` line for each file. **If not:** `lock timeout` means paste the same box again. `reserved subdomain already in use` means a store has the address `careers`: agree a new one with its seller first. Anything else: stop and ask Claude.

Last, check both names and the last Careers table:

```bash
psql "$PROD" -Atc "SELECT is_reserved_subdomain('careers'), is_reserved_subdomain('partners'), to_regclass('public.hr_messages') IS NOT NULL"
```

You see: `t|t|t`. **If you see `f|t|t`:** `0242` ran after `0244`. Do the three Careers boxes again. **Any other answer:** stop and ask Claude.

### Then the sales team migration

Right after the Careers files, and before the push: `0247`. It only adds tables, and Admin › Sales reads them. Rehearse it:

```bash
REHEARSED_0247=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.hr_emails') IS NOT NULL")" != t ]; then echo "STOP: run the Careers migrations first"
else
  (echo "BEGIN;"; cat 0247_sales_team.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0247=yes
  echo "rehearsal ok: $REHEARSED_0247"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0247" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0247_sales_team.sql && echo "0247 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 8 tables, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname IN ('admin_grants', 'sales_templates', 'sales_template_private', 'sales_members', 'sales_member_periods', 'sales_plan_versions', 'sales_plan_private', 'sales_plan_history')"
fi
```

You see: `0247 done`, then `8 of 8 tables, locked`. **If not,** nothing was changed: `users stayed busy for 30 seconds` means do both boxes again. With anything else, send the message to Claude.

Now give the owner the first access. It lets them see and set salaries, and give access to other admins. Type the email the owner signs in to Admin with:

```bash
read -rp "Owner's email: " OWNER
echo "INSERT INTO public.admin_grants (user_id, permission) SELECT id, 'sales.compensation' FROM public.users WHERE lower(email) = lower(:'email') AND role::text IN ('admin', 'super_admin') AND is_verified AND is_suspended IS NOT TRUE ON CONFLICT DO NOTHING;" | psql "$PROD" -v ON_ERROR_STOP=1 -v email="$OWNER"
```

It must report 1 row: `INSERT 0 1`. **If you see `INSERT 0 0`:** nobody got access now. The email is wrong, or that account isn't a verified admin, or it already has this access. See who has it:

```bash
psql "$PROD" -Atc "SELECT u.email, g.permission FROM public.admin_grants g JOIN public.users u ON u.id = g.user_id"
```

You see: one line, the owner's email and `sales.compensation`. **No line at all:** nobody has access. Do the box above again with the right email. **Any other email there:** stop and ask Claude. Everybody after the first gets access in Admin, never in SQL.

### Then where merchants come from

Right after `0247`, and before the push: `0248`. It adds a column to `sellers`, and **every page of the new code that reads a seller needs it**. Without it, those pages fail after the push.

First look at who can read `sellers` from outside, because the new column would show there too. This changes nothing:

```bash
psql "$PROD" -Atc "SELECT 'row security: ' || CASE WHEN relrowsecurity THEN 'on' ELSE 'OFF' END FROM pg_class WHERE oid = 'public.sellers'::regclass"
psql "$PROD" -Atc "SELECT 'policy: ' || policyname || ', ' || cmd || ', ' || array_to_string(roles, ' ') || ', rows: ' || coalesce(qual, '-') || ', new rows: ' || coalesce(with_check, '-') FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sellers'"
```

You see: `row security: on`, and nothing else. That means nobody can read or change a seller from outside, only our own servers can.

| You see | It means | Do |
|---|---|---|
| `row security: OFF` | Anybody with the public key of our sites may be able to read every seller | Don't go on and don't push. Send it to Claude. It is a problem today too, not only after the push. Turning it on is one line of SQL that Claude prepares and you approve. Our apps don't notice it, because they don't read this table through Supabase's public address |
| a line with `policy:` | Somebody may read or change some rows. The end of the line says which ones | Don't go on and don't push. Send the whole line to Claude, who checks that nobody reaches another seller's row, and that a seller can't change their own plan |

Then rehearse:

```bash
REHEARSED_0248=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.sales_members') IS NOT NULL")" != t ]; then echo "STOP: run 0247 first"
else
  (echo "BEGIN;"; cat 0248_merchant_origin.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0248=yes
  echo "rehearsal ok: $REHEARSED_0248"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0248" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0248_merchant_origin.sql && echo "0248 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 3 tables, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname IN ('merchant_acquisitions', 'merchant_acquisition_events', 'sales_credits')"
  psql "$PROD" -Atc "SELECT count(*) || ' of 1 column' FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'sellers' AND column_name = 'signup_origin'"
  psql "$PROD" -Atc "SELECT 'starts ' || changed_at FROM platform_switches WHERE key = 'sales_origin_repair'"
fi
```

You see: `0248 done`, `3 of 3 tables, locked`, `1 of 1 column`, and `starts` with the time it ran. Merchants from before that time stay without a source. **If not,** nothing was changed: `sellers stayed busy for 30 seconds` means do both boxes again. With anything else, send the message to Claude, and don't push.

### Then first payments

Right after `0248`, and before the push: `0249`. It adds three tables and one column, and fills in who has paid already. From the moment it runs, a merchant's first payment can credit an employee, so an old customer never counts as a new one. Rehearse it:

```bash
REHEARSED_0249=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.sales_credits') IS NOT NULL")" != t ]; then echo "STOP: run 0248 first"
else
  (echo "BEGIN;"; cat 0249_first_payments.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0249=yes
  echo "rehearsal ok: $REHEARSED_0249"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0249" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0249_first_payments.sql && echo "0249 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 3 tables, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname IN ('merchant_first_payments', 'sales_payment_minimums', 'sales_settings')"
  psql "$PROD" -Atc "SELECT 'counts from EGP ' || first_payment_min || ', waits ' || validation_days || ' days, starts ' || first_payments_since FROM sales_settings"
  psql "$PROD" -Atc "SELECT count(*) || ' paid before, ' || count(*) FILTER (WHERE rewardable) || ' can be credited' FROM merchant_first_payments"
fi
```

You see: `0249 done`, `3 of 3 tables, locked`, `counts from EGP 300.00, waits 14 days` with the time it ran, and how many merchants paid before, with `0 can be credited`. **If not,** nothing was changed: `lock timeout` means do both boxes again. With anything else, send the message to Claude, and don't push.

### Then invitations

Right after `0249`, and before the push: `0250`. It adds one table: the last invitation of each employee, with a hash of its link and never the link itself. Rehearse it:

```bash
REHEARSED_0250=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.sales_members') IS NOT NULL")" != t ]; then echo "STOP: run 0247 first"
else
  (echo "BEGIN;"; cat 0250_sales_invitations.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0250=yes
  echo "rehearsal ok: $REHEARSED_0250"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0250" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0250_sales_invitations.sql && echo "0250 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 1 table, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname = 'sales_invitations'"
fi
```

You see: `0250 done` and `1 of 1 table, locked`. **If not,** nothing was changed: `lock timeout` means do both boxes again. With anything else, send the message to Claude, and don't push.

### Then invites of merchants

Right after `0250`, and before the push: `0251`. It adds two tables: the merchants invited by partners and employees, with a hash of each link and never the link itself, and the addresses that want no more emails, as hashes. Every sign-up reads the first one. Rehearse it:

```bash
REHEARSED_0251=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.sales_invitations') IS NOT NULL")" != t ]; then echo "STOP: run 0250 first"
else
  (echo "BEGIN;"; cat 0251_merchant_invites.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0251=yes
  echo "rehearsal ok: $REHEARSED_0251"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0251" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0251_merchant_invites.sql && echo "0251 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 2 tables, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname IN ('merchant_invites', 'merchant_invite_opt_outs')"
fi
```

You see: `0251 done` and `2 of 2 tables, locked`. **If not,** nothing was changed: `lock timeout` means do both boxes again. With anything else, send the message to Claude, and don't push.

### Then the emails of those invites

Right after `0251`, and before the push: `0252`. It adds what the worker needs to send those invites by email, their links and the "Don't email me again" links, as hashes. It also builds one index on `email_events`: for a moment, news from Resend waits. Rehearse it:

```bash
REHEARSED_0252=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.merchant_invites') IS NOT NULL")" != t ]; then echo "STOP: run 0251 first"
else
  (echo "BEGIN;"; cat 0252_merchant_invite_emails.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0252=yes
  echo "rehearsal ok: $REHEARSED_0252"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0252" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0252_merchant_invite_emails.sql && echo "0252 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 2 tables, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname IN ('merchant_invite_links', 'merchant_invite_stop_links')"
fi
```

You see: `0252 done` and `2 of 2 tables, locked`. **If not,** nothing was changed: `lock timeout` means do both boxes again. With anything else, send the message to Claude, and don't push.

### Then what an employee notes about a merchant

Right after `0252`, and before the push: `0253`. It adds five columns to those invites. Only sales employees fill in three: the industry, the website and the social accounts of a merchant. The other two are for the partners' own list. Rehearse it:

```bash
REHEARSED_0253=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.merchant_invite_links') IS NOT NULL")" != t ]; then echo "STOP: run 0252 first"
else
  (echo "BEGIN;"; cat 0253_merchant_invite_details.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0253=yes
  echo "rehearsal ok: $REHEARSED_0253"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0253" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0253_merchant_invite_details.sql && echo "0253 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 5 columns' FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'merchant_invites' AND column_name IN ('industry', 'website', 'social_links', 'cancelled_at', 'note_key')"
fi
```

You see: `0253 done` and `5 of 5 columns`. **If not,** nothing was changed: `lock timeout` means do both boxes again. With anything else, send the message to Claude, and don't push.

### Then link visits and the permission to be contacted

Right after `0253`, and before the push: `0254`. It adds two tables that count visits from the links of partners and employees, with nothing about the visitors, and two empty columns on `sellers`: the name of the link that brought a merchant, and when they let their partner see their phone number. Rehearse it:

```bash
REHEARSED_0254=no
if [ "$(psql "$PROD" -Atc "SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'merchant_invites' AND column_name = 'note_key'")" != 1 ]; then echo "STOP: run 0253 first"
else
  (echo "BEGIN;"; cat 0254_partner_clicks_and_contact.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0254=yes
  echo "rehearsal ok: $REHEARSED_0254"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0254" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0254_partner_clicks_and_contact.sql && echo "0254 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 2 tables, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname IN ('partner_link_clicks', 'sales_link_clicks')"
  psql "$PROD" -Atc "SELECT count(*) || ' of 2 columns' FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'sellers' AND column_name IN ('referral_source', 'partner_contact_consent_at')"
fi
```

You see: `0254 done`, `2 of 2 tables, locked` and `2 of 2 columns`. **If not,** nothing was changed: if it says the tables stayed busy, do both boxes again. With anything else, send the message to Claude, and don't push.

### Then the other waiting migrations

Right after `0254`, and before the push: `0255` (payment gateways), `0256` (Tallaby Chat), `0257` (ShipBlu) and `0259` (Tallaby Chat for other websites). They belong to other features, but the push carries their code too. Compare the names with the list in `CLAUDE.md` rule 6. If one of them isn't in that list any more, it is already on production: take its name out of this box before you paste it. **Except `0256` and `0259`:** they are on production since 2027-01-01, but leave them in. `0242` and `0244` took the address `chat` off the list of reserved names, and `0256` puts it back. Running both again is safe. `0258` and `0260` to `0266` have their own boxes below. If the list has a higher number, stop and ask Claude.

```bash
LATER="0255_more_payment_gateways.sql 0256_store_chat.sql 0257_shipblu.sql 0259_chat_external.sql"
```

Rehearse them:

```bash
REHEARSED_LATER=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.partner_link_clicks') IS NOT NULL")" != t ]; then echo "STOP: run 0254 first"
elif [ -z "$LATER" ]; then echo "STOP: do the box above first"
else
  (echo "BEGIN;"; sed -E '/^(BEGIN|COMMIT);/d' $LATER; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_LATER=yes
  echo "rehearsal ok: $REHEARSED_LATER"
fi
```

You see: `rehearsal ok: yes`. Then run them:

```bash
if [ "$REHEARSED_LATER" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else for f in $LATER; do psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f "$f" && echo "$f done" || { echo "STOP at $f"; break; }; done; fi
```

You see: one `done` line for each file. **If not:** `lock timeout` means paste the same box again. If it says that a store already uses the address `chat`, agree a new one with its seller first. With anything else, send the message to Claude, and don't push.

**After `0256`, never run the Careers boxes again.** They would put back a shorter list of reserved names, and a store could take the address `chat`. If it happened, do the two boxes above again.

### Then the leads of the sales team

Right after the boxes above, and before the push: `0258`, `0260` to `0263`, `0265` and `0266`, always together and in this order. `0258` adds three tables: the businesses the sales team may invite, what happened to each, and the files they were imported from. `0260` lets those tables forget a merchant who deleted their account, and remember who edited a business. `0261` adds two tables: the merchants an employee asked for, and what an admin decided about a merchant. `0262` keeps a contact that was sent twice from being saved twice. `0263` ends a request nobody answered, and keeps an answer when the merchant deletes their account. `0265` lets a lead's history forget an address the lead had before, and adds an index on the address a store signed up with. `0266` adds an index that makes a manager's team page faster. Without them, ending somebody's work in Admin fails after the push, and so do the To do list and deleting a merchant's account. Rehearse them:

```bash
REHEARSED_0258=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.sales_members') IS NOT NULL")" != t ]; then echo "STOP: run 0247 first"
else
  (echo "BEGIN;"; cat 0258_sales_leads.sql 0260_sales_leads_forgotten.sql 0261_sales_merchant_cases.sql 0262_sales_lead_entry_key.sql 0263_sales_request_end.sql 0265_sales_final_fixes.sql 0266_lead_activities_by_kind.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0258=yes
  echo "rehearsal ok: $REHEARSED_0258"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0258" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0258_sales_leads.sql -f 0260_sales_leads_forgotten.sql -f 0261_sales_merchant_cases.sql -f 0262_sales_lead_entry_key.sql -f 0263_sales_request_end.sql -f 0265_sales_final_fixes.sql -f 0266_lead_activities_by_kind.sql && echo "0258, 0260 to 0263, 0265 and 0266 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 5 tables, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname IN ('sales_leads', 'sales_lead_activities', 'sales_lead_imports', 'sales_merchant_requests', 'sales_case_decisions')"
  psql "$PROD" -Atc "SELECT (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname IN ('sellers_signup_email_idx', 'sales_lead_activities_kind_idx')) || ' of 2 indexes, ' || (SELECT count(*) FROM pg_proc WHERE oid = to_regprocedure('public.sales_lead_activities_guard()') AND prosrc LIKE '%= ''none''%') || ' of 1 rule'"
fi
```

You see: `0258, 0260 to 0263, 0265 and 0266 done`, `5 of 5 tables, locked` and `2 of 2 indexes, 1 of 1 rule`. **If not,** nothing was changed: `lock timeout` means do both boxes again. With anything else, send the message to Claude, and don't push.

### Then a partner's own commission

Right after the boxes above, and before the push: `0264`. It adds a table with the percentage and the months an admin gives a partner. Nobody's commission changes: a partner with no row there earns 20 % for 12 months. Without it, partner pages and Admin › Partners fail after the push, and commissions wait for the daily repair. Rehearse it:

```bash
REHEARSED_0264=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.partner_link_clicks') IS NOT NULL")" != t ]; then echo "STOP: run 0254 first"
else
  (echo "BEGIN;"; cat 0264_partner_terms.sql; echo "ROLLBACK;") | psql "$PROD" -q -v ON_ERROR_STOP=1 && REHEARSED_0264=yes
  echo "rehearsal ok: $REHEARSED_0264"
fi
```

You see: `rehearsal ok: yes`. Then run it:

```bash
if [ "$REHEARSED_0264" != yes ]; then echo "STOP: the rehearsal above must say yes first"
else
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0264_partner_terms.sql && echo "0264 done"
  psql "$PROD" -Atc "SELECT count(*) || ' of 1 table, locked' FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relname = 'partner_terms'"
fi
```

You see: `0264 done` and `1 of 1 table, locked`. **If not,** nothing was changed: `lock timeout` means do both boxes again. With anything else, send the message to Claude, and don't push.

### The login table

An invite asks whether the address has an account. This only reads, and shows that the login table can answer that quickly:

```bash
psql "$PROD" -Atc "SELECT 'index: ' || (SELECT count(*) FROM pg_index x JOIN pg_class c ON c.oid = x.indexrelid WHERE x.indrelid = 'auth.users'::regclass AND x.indisunique AND x.indisvalid AND pg_get_indexdef(x.indexrelid) LIKE '% USING btree (email) WHERE (is_sso_user = false)') || ', other addresses: ' || (SELECT count(*) FROM auth.users WHERE is_sso_user OR email <> lower(email))"
```

You see: `index: 1, other addresses: 0`. **If not,** don't push, and send the line to Claude. Never add an index to `auth` yourself: that schema is Supabase's.

### Resend, for the invites of merchants

An invite goes to somebody who didn't ask for it, so some will bounce and some people will press "spam". Resend then stops **every** email of the same Resend account to that person: their order emails and their sign-in codes too. A second domain in the same account doesn't help, because the list is of the whole account. So invites have settings of their own, and until they are set no invite goes out: it waits, and the worker's log says "no invite of a merchant is sent until…". An invite ends 60 days after it was made (an employee's after 14), also while it waits. Choose one:

- **A second Resend account (advised).** A complaint about an invite only stops invites. Create the account, add a domain that only sends invites, such as `invites.tallaby.com`, add its DNS records in Cloudflare and wait for "Verified". Then make an API key.
- **The main account, on purpose.** Nothing to create. But whoever presses "spam" on an invite, or whose address bounces once, gets no email from Tallaby any more until you take them off the list by hand, also if they buy from a store or open one themselves later.

| Name | Second account | Main account, on purpose |
|---|---|---|
| `INVITE_RESEND_API_KEY` | the new account's key | the same value as `RESEND_API_KEY` |
| `INVITE_EMAIL_FROM` | an address on the new domain, such as `hello@invites.tallaby.com` | an address on a domain verified there, such as `info@tallaby.com` |
| `INVITE_RESEND_WEBHOOK_SECRET` | the new webhook's signing secret | leave it out |

Set the same values on `tallaby-worker`, which sends, and on `tallaby-backend`, which hears from Resend. Type them in Coolify yourself, and redeploy both.

In the second account, open **Webhooks** and add the address that the main account's webhook has, ending in `/api/webhooks/resend`, with the events `email.sent`, `email.delivered`, `email.bounced`, `email.complained`, `email.failed` and `email.suppressed`. Copy its signing secret into the table's third name; without it nobody hears of bounces and complaints, and the worker's log says so when it starts. With the main account, turn the same six on in its own webhook. If you move from the main account to a second one later, leave them on there: complaints about older invites still come that way. Without them, an invite to an address that doesn't exist stays "sent", and a merchant who marks one as spam can be invited again.

**To let somebody get emails again:** in the Resend account that stopped them, open **Emails › Suppressions** (resend.com/emails/suppressions), search for the address, then **⋯ › Remove email address**. Do it only when they ask, and for a bounce only when the mailbox works now: another bounce or complaint puts them back. It doesn't bring invites back: Tallaby keeps its own list of who said no.

### The test accounts

Still before the push. `TOP_UP_TEST_ACCOUNTS` must have the same value on four apps, or a test payment counts as a merchant's first payment and can credit an employee: `tallaby-dashboard` (which has it), `tallaby-backend` and `tallaby-admin` confirm payments, and `tallaby-worker` saves the missed ones every night. Copy the dashboard's value to the other three in Coolify, and redeploy those three. Then open **Terminal** in each of the four and run:

```bash
printf %s "$TOP_UP_TEST_ACCOUNTS" | grep -o @ | wc -l; printf %s "$TOP_UP_TEST_ACCOUNTS" | sha256sum | cut -c1-12
```

You see: how many emails there are, and a short code, the same two on all four. No email is shown. **If one shows `0` and `e3b0c44298fc`,** the value isn't there: set it and redeploy that app. If a code differs, copy the value again. Don't push before all four are the same.

From then on, only add emails to this list, on all four, and never take one off: that account's old test payments would then count as real.

### One more value on tallaby.com

Still before the push. Open **Terminal** in `tallaby-marketing` and run:

```bash
[ -n "$REVALIDATE_SECRET" ] && echo set || echo missing
```

You see: `set`. The value itself is never shown. **If it says `missing`,** copy it from `tallaby-dashboard` in Coolify and redeploy. For a day, tallaby.com remembers who opened a partner's link as a hash of their address, made with this value. Without it, anybody who can read Redis could guess the addresses back.

### Undo of step 3

**Undo of `0264`:** the "Rollback" lines at its top, with Claude, only while the old code runs. Every partner's own percentage and months are lost.

**Undo of `0258`, `0260` to `0263`, `0265` and `0266`:** the "Rollback" lines at the top of `0261`, then those of `0258`, then `DROP INDEX public.sellers_signup_email_idx;`, with Claude, only while the old code runs. Every lead and its history are lost, and so is every request for a merchant.

**Undo of `0255` to `0257` and `0259`:** none needed. The code live today works with them. Each has a "Rollback" at its top, for Claude.

**Undo of `0254`:** the "Rollback" lines at its top, with Claude, only while the old code runs. The visits, the names of links and the permissions are lost.

**Undo of `0253`:** the "Rollback" lines at its top, with Claude, only while the old code runs. What employees noted is lost, and which undelivered invites a partner cancelled.

**Undo of `0252`:** the "Rollback" lines at its top, with Claude, only while the old code runs.

**Undo of `0251`:** the "Rollback" line at its top, with Claude, only while the old code runs.

**Undo of `0250`:** the "Rollback" line at its top, with Claude. Before the push it changes nothing; after it, first turn the sales team off (step 14).

**Undo of `0249`:** the "Rollback" list at its top, with Claude, only while the old code runs.

**Undo of `0248`:** the "Rollback" list at its top, with Claude, only while the old code runs.

**Undo of `0247`:** the "Rollback" list at its top, with Claude, only before the push and before anybody was added to the team.

**Undo of `0242`:** the "Rollback" list at the top of `0242_partners.sql`, with Claude, and only while the old code runs.

## 4. Supabase

Authentication › URL Configuration › Redirect URLs › add `https://partners.tallaby.com/**`. Without it, the links in emails and Google sign-in open the wrong site. Google itself needs no change.

**Undo:** remove the line.

## 5. Push

**Everything in this list must be true before the push.** Each line leads to its step. Values are typed in Coolify by you, and never go into a chat or a file.

**The database** (steps 1 to 3)

- [ ] `0232` to `0240`: [step 1](#1-open-a-terminal-then-run-0232-to-0240)
- [ ] `0242`: [step 3](#3-run-0242-then-the-careers-migrations), then [Careers](#then-the-careers-migrations)
- [ ] [`0247`, and the owner's access](#then-the-sales-team-migration)
- [ ] [Nobody reads `sellers` from outside, then `0248`](#then-where-merchants-come-from)
- [ ] [`0249`](#then-first-payments), [`0250`](#then-invitations), [`0251`](#then-invites-of-merchants), [`0252`](#then-the-emails-of-those-invites), [`0253`](#then-what-an-employee-notes-about-a-merchant), [`0254`](#then-link-visits-and-the-permission-to-be-contacted)
- [ ] [`0255` to `0257` and `0259`](#then-the-other-waiting-migrations), [`0258`, `0260` to `0263`, `0265` and `0266`](#then-the-leads-of-the-sales-team), [`0264`](#then-a-partners-own-commission)
- [ ] [The login table answers quickly](#the-login-table)
- [ ] `0243` comes after the push (step 9)

**The settings, by app**

| App | Names | Step |
|---|---|---|
| `tallaby-worker` | `INVITE_RESEND_API_KEY`, `INVITE_EMAIL_FROM`, `INVITE_RESEND_WEBHOOK_SECRET` | [Resend](#resend-for-the-invites-of-merchants) |
| | `TOP_UP_TEST_ACCOUNTS` | [The test accounts](#the-test-accounts) |
| `tallaby-backend` | the same four | the same two |
| | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `INTERNAL_API_SECRET` | [Step 14](#14-open-the-sales-team) |
| `tallaby-dashboard` | `TOP_UP_TEST_ACCOUNTS` (it has it) | [The test accounts](#the-test-accounts) |
| `tallaby-admin` | `TOP_UP_TEST_ACCOUNTS` | [The test accounts](#the-test-accounts) |
| | `BACKEND_API_URL`, `INTERNAL_API_SECRET` | [Step 14](#14-open-the-sales-team) |
| `tallaby-marketing` | `REVALIDATE_SECRET` | [One more value](#one-more-value-on-tallabycom) |
| | `SUPABASE_SERVICE_ROLE_KEY` | [Step 11](#the-page-that-an-invited-merchant-opens) |

**Supabase**

- [ ] The address of partners.tallaby.com: [step 4](#4-supabase)
- [ ] The address of tallaby.com covers Google's return: [step 11](#the-page-that-an-invited-merchant-opens)
- [ ] Manual linking is off, secure email change is on, and you know the "Email OTP Expiration": [step 14](#14-open-the-sales-team)

**The rest**

- [ ] The privacy page is ready and goes out with this push: [below](#the-privacy-page-of-this-push)
- [ ] The help page `settings/partner-code` and the changelog entry `partner-code` are written (2027-01-02) and go out with this push. Sellers see what they describe from the push on, also while both switches are off. **If the push is on another day,** ask Claude to put that day as the entry's `date` and run `changelog:card partner-code` again: the date is on the image
- [ ] The changelog entry of the 20 % program is ready, and a second admin exists: [Before you start](#before-you-start)
- [ ] No rule in Cloudflare caches pages: further down in this step
- [ ] Both switches are off. The box below says so
- [ ] Other features go out with this push too (Careers, Tallaby Talent, payment gateways, Tallaby Chat, ShipBlu). Ask Claude whether one of them still needs a setting

### The privacy page of this push

From the push on, every sign-up has a partner code field, a merchant can let their partner see their phone number, and visits of partners' links are counted. This is so even while `partners_open` is off. So tallaby.com's privacy page must say it on the same day, not on opening day. **Written 2027-01-02** (section "Partners and our sales team"), so it goes out with the push. Read it once in both languages. It says:

- A merchant's partner sees their phone number only while the merchant allows it. It is off at first, and the merchant can turn it off at any time in their account settings.
- A partner sees the store's name, its plan and stage, what it paid Tallaby, and the name of the link that brought it.
- We count the visits of partners' and employees' links for each day. Nothing about the visitor is saved with that number. To count a visitor once a day, we keep a hash of their network address for about a day.
- The cookie that remembers a partner's link for 60 days also holds the name of that link.

### Check, then push

In the same window, check that everything of step 3 is there: the three reserved names, the last Careers table, what the last sales files added, the other features, the leads of the sales team, a partner's own commission, and the clock.

```bash
psql "$PROD" -Atc "SELECT is_reserved_subdomain('careers'), is_reserved_subdomain('partners'), to_regclass('public.hr_messages') IS NOT NULL, to_regclass('public.merchant_first_payments') IS NOT NULL, to_regclass('public.sales_invitations') IS NOT NULL, to_regclass('public.merchant_invites') IS NOT NULL"
psql "$PROD" -Atc "SELECT to_regclass('public.merchant_invite_links') IS NOT NULL, to_regclass('public.partner_link_clicks') IS NOT NULL, to_regclass('public.store_chat_settings') IS NOT NULL, is_reserved_subdomain('chat'), (SELECT pg_get_constraintdef(oid) LIKE '%opay%shipblu%' FROM pg_constraint WHERE conname = 'store_integrations_provider_check' AND conrelid = 'public.store_integrations'::regclass)"
psql "$PROD" -Atc "SELECT count(*) || ' of 4 columns' FROM information_schema.columns WHERE table_schema = 'public' AND (table_name = 'merchant_invites' AND column_name IN ('cancelled_at', 'note_key') OR table_name = 'sellers' AND column_name IN ('referral_source', 'partner_contact_consent_at'))"
psql "$PROD" -Atc "SELECT count(*) || ' of 6 columns' FROM information_schema.columns WHERE table_schema = 'public' AND (table_name, column_name) IN (('ai_usage_logs', 'owner_ref'), ('chat_accounts', 'bought_replies'), ('sales_leads', 'forgotten_at'), ('sales_lead_activities', 'email_hash_before'), ('sales_lead_activities', 'entry_key'), ('partner_terms', 'percent'))"
psql "$PROD" -Atc "SELECT (SELECT prosrc LIKE '%forgotten_at%' FROM pg_proc WHERE oid = to_regproc('public.sales_lead_activities_guard')), (SELECT pg_get_constraintdef(oid) LIKE '%expired%' FROM pg_constraint WHERE conname = 'sales_merchant_requests_state_check'), (SELECT pg_get_constraintdef(oid) LIKE '%terms_changed%' FROM pg_constraint WHERE conname = 'partner_notifications_type_check')"
psql "$PROD" -Atc "SELECT count(*) || ' switches on, clock ' || current_setting('timezone') FROM platform_switches WHERE key IN ('partners_open', 'sales_team_open') AND enabled"
```

You see: `t|t|t|t|t|t`, `t|t|t|t|t`, `4 of 4 columns`, `6 of 6 columns`, `t|t|t` and `0 switches on, clock UTC`. **Anything else: don't push.** A missing column would break every page that reads a seller, and a clock that isn't UTC can make "days left" wrong by a day. Stop and ask Claude.

Then open Cloudflare › `tallaby.com` › Caching › Cache Rules, and Rules › Page Rules. No rule may say "Cache Everything" or cache pages: from this push each page sets a cookie for its visitor, and a cached page would give one visitor's cookie to everybody. The rule for `/_next/image*` is right. **If you find another one, don't push.** Ask Claude.

Then one push of `main`. Tell Claude "push main", or run it yourself:

```bash
git push origin main
```

The `partners-image` workflow builds `ghcr.io/elsharkawy159/tallaby-partners:main` with the dashboard's three public values, so there are no new ones to add. Its redeploy step is skipped until step 7.

You see: every image workflow green in GitHub › Actions, and `test` too.

**The worker may not deploy by itself.** It sends the partner emails and adds missed commissions. If the variable `COOLIFY_WORKER_APP_UUID` isn't in GitHub, run the **worker-image** workflow by hand and redeploy `tallaby-worker` in Coolify.

**If a workflow is red:** the old version of that app keeps running, and works. Fix it and push again. Don't go to step 9 until all are green.

**Undo:** redeploy the previous image of an app in Coolify (`:sha-…`). Safe until step 10.

## 6. Coolify, right after the image is built

**This app is deployed last.** Create it now, but press **Deploy** only when the other six run the new code: do step 8 for `tallaby-storefront`, `tallaby-marketing`, `tallaby-dashboard`, `tallaby-admin`, `tallaby-backend` and `tallaby-worker` first. Only this app makes links with a name, such as "instagram". The old code reads the cookie of such a link as no code at all, so a merchant who signs up there would lose their partner, and nothing repairs that. For the same reason, once partners have shared links with a name, don't put an older image back on the storefront, tallaby.com or the dashboard.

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

The site needs no `SUPABASE_SERVICE_ROLE_KEY`. For this site the backend and the worker need nothing new. Their `TOP_UP_TEST_ACCOUNTS` was set at the end of step 3.

**Healthcheck:** type Container command, `node /app/healthcheck.mjs`, interval 5, timeout 5, retries 24, start period 10, then **Enable**. It asks `/robots.txt` and one Arabic page, `/login`.

**Domain, last:** `https://partners.tallaby.com`, once the storefront runs the new code: it must know that `partners` is not a store's name. The `*` record in Cloudflare already points here. Until the domain is set, the address opens the storefront.

You see: the app is "healthy", `https://partners.tallaby.com/api/health` answers `{"ok":true}`, and `https://partners.tallaby.com/login` opens in Arabic.

**If `/login` says "too many redirects":** remove `HOSTNAME` from the environment and redeploy.

**Undo:** remove the domain. The address opens the storefront again.

## 7. GitHub

Settings › Secrets and variables › Actions:

- variable `COOLIFY_PARTNERS_APP_UUID`: the app's id in Coolify
- secret `COOLIFY_PARTNERS_DEPLOY_TOKEN`: a Coolify token with Deploy + Read

From then on every push that touches the app redeploys it. Then ask Claude to turn on the two partners lines in `.github/workflows/uptime.yml`.

You see: run `partners-image` by hand once. Its last deploy step is green.

**Undo:** delete the variable. The deploy step is skipped again.

## 8. Check that every app runs the new code

In Coolify, open each app › **Terminal** and run:

```bash
echo $DEPLOY_ID
```

Do it for `tallaby-storefront`, `tallaby-marketing`, `tallaby-dashboard`, `tallaby-admin`, `tallaby-backend`, `tallaby-worker` and `tallaby-partners`.

You see: a commit id. It must be the pushed commit, or a later one. The newest ones, newest first, in the Git Bash window:

```bash
git log origin/main -10 --format="%H %s" | cat
```

In each app's Deployments page the last one must be "Finished", with no older container still running.

**If one is older:** redeploy it and look again. Don't go on: after step 10 the old code gives a seller a link with no partner row behind it, and the database refuses a sign-up through that link.

## 9. Rehearse `0243`

Only when step 8 is right for every app.

```bash
REHEARSED_0243=no
if [ "$(psql "$PROD" -Atc "SELECT to_regclass('public.partners') IS NOT NULL")" != t ]; then echo "STOP: 0242 isn't on this database. Go back to step 2"
else
  psql "$PROD" -v ON_ERROR_STOP=1 -At -c "\timing on" -c "BEGIN" -f 0243_partners_links.sql -c "ROLLBACK" && REHEARSED_0243=yes
  echo "rehearsal ok: $REHEARSED_0243"
fi
```

You see: `ROLLBACK`, then `rehearsal ok: yes`. In our test with 50,000 sellers and 20,000 commissions it took about 1 second. Sellers' pages wait for that long.

**If you see `rehearsal ok: no`,** nothing was changed:

| Message | Do |
|---|---|
| `the tables stayed busy for 30 seconds` | Run it again |
| `rows have a referrer with no partner row` or `referral code that is not their partner row's` | Stop. Send the message to Claude: it names the partners. Don't edit rows by hand |

## 10. Run `0243`

After step 9, and before `partners_open`.

```bash
if [ "$REHEARSED_0243" != yes ]; then echo "STOP: do step 9 first, in this window"
else
  psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-before-0243.txt &&
  psql "$PROD" -q -1 -v ON_ERROR_STOP=1 -f 0243_partners_links.sql && echo "0243 done" &&
  psql "$PROD" -v ON_ERROR_STOP=1 -At -f ../scripts/check-partners-parity.sql > ~/partners-after-0243.txt &&
  diff ~/partners-before-0243.txt ~/partners-after-0243.txt && echo "sums equal"
  psql "$PROD" -Atc "SELECT count(*) || ' new links' FROM pg_constraint WHERE conname LIKE '%\_partner\_fkey'"
fi
```

You see: `0243 done`, `sums equal`, `3 new links`. From now on the worker adds missed commissions once a day, for payments made after this moment. **If there is no `0243 done`:** nothing was changed; use the table in step 9. **If the connection dropped:** do the first box of step 1, then steps 9 and 10 again. That is harmless, also when it had gone through. **If there is no `sums equal`:** as in step 3.

**From here, never put an older version of any app back.** Fix the problem in new code. If an old version must run again, ask Claude to do the "Rollback" list at the top of `0243` first, and only while `partners_open` has never been on. It needs one part of `0242`, never the whole file.

## 11. Test on the real site

`partners_open` is still off, so a new person can sign up but not join: "joining opens soon" is right. A seller can join.

1. **Sign up** with a new email. Above the form, the page must say that joining isn't open to everyone yet. The confirmation email arrives, and its link opens partners.tallaby.com.
2. **Google sign-in.** Never tried before this day: it can't be tested on our computers.
3. **Password reset.** The link opens partners.tallaby.com, and the new password works.
4. **A seller:** open partners.tallaby.com while signed in to the dashboard. Accept the terms. The merchants and earnings match **Affiliate program** in the dashboard.
5. **The closing code:** with a test seller who earned nothing, Settings › close the account. The code arrives by email. Finish it. In **Admin › Partners**, open that partner and reopen the account.
6. Try all of it once on a phone, in Arabic and in English. Also with one very long store name: it must not push the page sideways.
7. **Admin › Partners:** the four tabs open for an admin. A moderator now sees only the list of partners, not withdrawals or ID checks.
8. **Admin › Sales team › People** opens for the owner, with a button "Add a person". For any other admin it says "You don't have access to the sales team". You can add employees once the four checks at the end of this step are done. No email is sent, and they have no pages until the sales team is open (step 14), but their code already counts the merchants who sign up with it from their joining day. If somebody is already a partner with that email, the partner site tells them from their joining day that they are on the sales team and can't invite as a partner.

**If sign-in fails:** check step 4 of this page, then the two Supabase values. **If no code arrives:** check `BACKEND_API_URL`, `INTERNAL_API_SECRET` and `REVALIDATE_SECRET`.

### The page that an invited merchant opens

The two settings here come **before the push**. The four checks come after it, before step 13 and before step 14.

This page makes their login, so `tallaby-marketing` needs `SUPABASE_SERVICE_ROLE_KEY`, which no page there used before. In Coolify, open `tallaby-marketing` › **Environment Variables**. If the name is missing, copy its value from `tallaby-backend` yourself, leave **Build Variable** off, and redeploy. Without it every new merchant with an invite reads "Something went wrong. Try again."

**Add nobody else in Admin › Sales team › People before the four checks at the end of this step are done**, although the button already works (point 8 above).

In Supabase › Authentication › URL Configuration › **Redirect URLs**, look at the entry of tallaby.com. Google's return to this page is `https://tallaby.com/api/auth/signup-callback?from=google`, and Supabase compares the whole address. An entry that ends in `/**` covers it (the same for `www`, if it is there). One that ends in `signup-callback` doesn't: add `https://tallaby.com/**`.

Four checks of this page on the real Supabase, before you open anything to other people. Until now they ran only against a stand-in. Use three email addresses of your own that have no Tallaby account: A, B and C, where C is a Google account. Check 1 gives A a store, so check 3 needs C.

Checks 1 and 3 each need an invitation, and none goes out while both switches are off. Send them as an employee, with the sales team's switch on for a few minutes. That switch changes nothing for anybody who isn't in **Admin › Sales team › People**, and only you are there. Partners, sellers and visitors see no difference in those minutes.

**Never use `partners_open` for this.** While it is on, everybody can join, search engines may list the site, the dashboard's Affiliate program page changes and withdrawals ask for an ID. So a **partner's** invite can't be tried before step 13. It uses the same page, the same sender and the same worker as an employee's, so these checks cover all but its words.

- **Prepare C:** open partners.tallaby.com in a private window, press **Continue with Google** with C, and close the window at "Joining opens soon". C now has a login and no store.
- **Prepare yourself:** do the environment values and the two Supabase settings of step 14, and the three `INVITE_…` values of step 3. In **Admin › Sales team › People** add yourself, with a fourth email of yours and today as joining day. Add nobody else before these checks are done.
- **Switch on** with the command of step 14. Press **Send the invitation** on your own page in Admin, open that email and choose your password. At partners.tallaby.com/team/invites invite A, then C.
- **Switch off** with the undo of step 14 once both emails have arrived, not before: an invitation that still waits isn't sent while it is off. The links in the emails keep working.

The stores made here count as merchants you brought. They are tests: don't top them up.

1. **Taking over a login that nobody confirmed.** In a private window, sign up on tallaby.com with A and a first password, and don't open the confirmation email. In your normal window, open the invitation to A, choose a second password and create the store. Then, in the private window, refresh and open the confirmation email. You must not be signed in there, and the first password must not work on the login page.
2. **Signing up twice.** Sign up on tallaby.com with B, a first password and a first phone number, and don't confirm it. Sign up with B again, with another password and phone number. In Supabase › Authentication › Users, open B: the phone number in its metadata must still be the first one. Then confirm the email: only the first password works.
3. **Google.** Open the invitation to C in a private window, press **Continue with Google** and cancel at Google: the page must say that the sign-in wasn't completed. Press it again and finish: you must be back on the invitation, signed in. Don't create the store before check 4.
4. **Nothing keeps the page.** In the browser's tools › Network, open the invitation to C again and look at the first answer: `cache-control` must hold `no-store`.

If one of them goes another way, leave the switches off and tell Claude.

## 12. Opening day: the pages first

Ask Claude to update these in Arabic and English, and deploy them before the switch:

- **Help pages** (docs.tallaby.com): `settings/affiliate-program`, `settings/delete-account` and `dashboard-tour`. Then `pnpm --filter @workspace/lib docs:bundle`.
- **tallaby.com/affiliates** and **tallaby.com/delete-account**. Today they say you need a seller account.
- **The program's terms** (on `/affiliates`). Add:
  - anyone can join, with no store
  - a merchant counts through the partner's link, code or invite
  - money goes only to an account in the partner's own name
  - we check an ID before the first withdrawal
  - what happens to a suspended and to a closed account
  - closing gives up the balance, and a withdrawal refused after closing is lost
- **The privacy page:** the ID details we keep, and what happens to payout details when an account closes. What it says about partner links and phone numbers went out with the push already ([step 5](#the-privacy-page-of-this-push)).
- **The changelog entry** (`changelog-entry` skill).

Before the switch, **pay or refuse the withdrawals that are already waiting** in Admin › Partners › Withdrawal requests. They were asked for with no ID check, so "Checked name" is empty: compare the account holder's name with the seller's by hand.

## 13. Open it

```bash
psql "$PROD" -c "INSERT INTO platform_switches (key, enabled, changed_at) SELECT 'partners_open', true, now() WHERE (SELECT count(*) FROM pg_constraint WHERE conname LIKE '%\_partner\_fkey') = 3 ON CONFLICT (key) DO UPDATE SET enabled = true, changed_at = now()"
```

You see: `INSERT 0 1`. **If you see `INSERT 0 0`:** nothing was opened, because `0243` isn't there. Go back to step 9. Pages can take up to a minute to follow; money actions follow at once.

- partners.tallaby.com shows "Join", and search engines may list it.
- **Affiliate program** in the dashboard becomes a short card that leads there.
- Every withdrawal needs a checked ID and an account in the same name.

Then join with the test email of step 11, open a new store through its link, and check that the merchant shows on the partner's page and that the email arrives. Then press **Invite a merchant** on that partner's Merchants page, invite one more address of yours, and check that the email arrives and its link opens.

**Undo:**

```bash
psql "$PROD" -c "UPDATE platform_switches SET enabled = false, changed_at = now() WHERE key = 'partners_open'"
```

Nobody new can join, the dashboard's old page is back, and withdrawals ask for no ID. Partners who already joined keep their account and their money. Don't go back further than this: the money of partners with no store can't be linked to a seller.

## 14. Open the sales team

**Before the first import of leads** (Admin › Sales team › Leads works from the push on, also while this switch is off): tallaby.com's privacy page must say where we get the contacts of businesses, what we use them for, and that a business can ask us to delete them. **Written 2027-01-02**, in the same section. It says we take them from what the business publishes: if a list comes from anywhere else, change the text first.

This is a switch of its own: it needs the sites running (step 11), not step 13. Until it is on, an employee sees the same as anybody else, and Admin refuses to send an invitation.

The **backend** makes the link of the invitation, so it needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, next to `INTERNAL_API_SECRET`. Admin needs `BACKEND_API_URL` and `INTERNAL_API_SECRET`. Without them the button says "The email didn't go out".

```bash
psql "$PROD" -c "INSERT INTO platform_switches (key, enabled, changed_at) VALUES ('sales_team_open', true, now()) ON CONFLICT (key) DO UPDATE SET enabled = true, changed_at = now()"
```

You see: `INSERT 0 1`.

**How long an invitation works.** 14 days, once. Every new try ends the link before it, even when its email doesn't go out. For somebody without an account the email also holds a Supabase link, which is often shorter: **Supabase › Authentication › Sign In / Providers › Email › Email OTP Expiration**, 3600 seconds (one hour) unless somebody changed it. Supabase advises no more than 86400 (one day). It also sets how long confirmation and password-reset links last. Look at the number before the first invitation: with one hour, tell the person to open the email at once. When it is too late, send the invitation again.

**Check two settings in Supabase first.** Somebody who can open a login in a second way could reach an employee's page through it.

1. **Supabase › Authentication › Sign In / Providers › User Signups › Allow manual linking**: off.
2. **Supabase › Authentication › Sign In / Providers › Email › Secure email change**: on. A change of email then needs a click in both mailboxes, the old and the new.

If a name differs in your Supabase, search the page for "linking" and "email change". If a setting isn't as written here, change it and save.

**Only the link in the invitation email opens an employee's page.** Signing in at partners.tallaby.com by any other way, or choosing a new password, never does.

**Try these three right away,** each with a test employee whose email you can open: **Admin › Sales team › People**, open the person, **Send the invitation**. They need the real Supabase and email services, so nobody could try them before.

1. **An email with no Tallaby account.** The button opens "Choose your password". Saving it leads to partners.tallaby.com/team, with their link and code.
2. **An email that already has a Tallaby account with a password.** The button opens "Your Tallaby invitation". Signing in there leads to /team. With a second such employee, press "Forgot your password?" there instead and choose a new password from that email. The sign-in page then asks to open the invitation email again. Press its button and sign in with the new password: that leads to /team.
3. **An email whose Tallaby account was made with Google and has no password.** Press the button in the email, then "Continue with Google": it leads to /team. If the account has a password too, the page asks for it after Google. That is on purpose: Google doesn't show who chose that password.

**"We can't open the invitation with this account. Contact the person who invited you."** The account can also be opened with a Google account that has another email, so nothing was connected. It happens to somebody who made their account with Google and changed its email later. Ask them which email they use only for themselves and has no Tallaby account yet, correct it on their page in Admin, and send the invitation again.

If one doesn't end at /team, turn the switch off (below) and tell Claude which one, and what the page said.

**Undo:**

```bash
psql "$PROD" -c "UPDATE platform_switches SET enabled = false, changed_at = now() WHERE key = 'sales_team_open'"
```

Their pages close and no invitation goes out. Their links keep counting.

## Every day after

- **Never type an ID number or an account number into a refusal reason.** The partner reads that text on the site and by email.
- **Never reopen a closed partner by hand in SQL.** Use Admin › Partners. It writes the record that later sums need.
- **A partner who was reopened twice:** before you pay them, compare their balance by hand with their commissions, withdrawals and the amounts they gave up.
- **Never delete a row from `partners`.** Suspend or close the account.
- An admin who is also a partner can't decide on their own account. Another admin does it.
