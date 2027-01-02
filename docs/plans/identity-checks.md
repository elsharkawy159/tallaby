# ID checks with photos (ROADMAP.md F-217)

Approved by the owner 2027-01-02: "Build it all. Partners, Tallaby Pay and Talent's optional badge; staging only, not production."

**Goal.** Whoever must confirm who they are sends photos of the document, not a typed number. One check serves every product.

## How it works

- **What is sent:** the legal name, and front and back photos of a national ID. A passport needs its photo page only, a commercial register one photo. JPG, PNG or WebP, 10 MB each.
- **Who it counts for:** an approved national ID or passport counts in Partners, Tallaby Pay and Talent. A commercial register names a business, so it counts in Tallaby Pay only.
- **State:** any approved check, else any waiting one, else the newest refusal, else none. Partners and Talent look at personal documents only. A refusal of an approved check (revoke) counts everywhere.
- **Talent:** optional. It only adds the "ID verified" badge.
- **Admin › Identity checks:** the photos open through 60-second links, and each opening is in the audit log. The admin types the number from the photo to approve, so one ID on two accounts is still found. Nobody decides on their own account.
- **Deleting:** photos of a refused check go after 30 days. Everything goes when the last account that uses the check closes.

## Where it is

| Part | Place |
| --- | --- |
| Table, bucket, triggers | `packages/db/migrations/0268_identity_checks.sql` |
| Rules (pure) | `packages/lib/src/identity/identity.lib.ts` |
| Sending, state, sweep | `packages/lib/src/identity/identity.server.ts`, `files.server.ts` |
| Admin decisions | `packages/lib/src/identity/admin.server.ts` |

Files are in the private bucket `identity-documents`, at `<userId>/<checkId>/<front|back>.<ext>`. The server builds the path from the session, so nobody can name another person's file. The bucket has no policies.

## Approaches

1. **One shared table (chosen).** One check per person, one queue, one place that deletes photos.
2. Photo columns on `partner_identities` and `tallaby_pay_kyc`. Less work, but Talent needs a third copy and people upload the same ID in each product.

## The old tables

`partner_identities` and `tallaby_pay_kyc` stay. 0268 copies their rows (`legacy` = `partner` or `seller`), and triggers copy what the code live before the deploy still writes. The new code never writes them. A copied row that waits is reviewed on the number the person typed.

## Rules that apply

`CLAUDE.md` 3, 4, 5, 6, 7 (no ledger change), 10, 13, 15, 22. The legal name and the number never go in a log, an audit row or a notification.

## Done when

- A withdrawal is blocked without an approved check and works with one, for a photo check and for an old one.
- Nobody can read, name or overwrite another person's photo. Anonymous and signed-in Supabase clients can't read the table or the bucket.
- The migration runs twice without a change and is on staging only.
