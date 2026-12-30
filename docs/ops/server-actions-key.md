# One key for every build, so a deploy doesn't break open pages

Every button that saves something calls a "server action". Next.js names each one with a hash of a build key, the file and the function. Each build makes a new key, so after a deploy a page that was already open calls names the server no longer knows: the save fails, also for a shopper at checkout.

With the same key in every build the names stay the same, and an open page keeps working. (Checked 2026-12-27 on six local builds: all 780 names are exactly that hash.)

## Set it up (once, about a minute)

1. Make a key:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

2. GitHub › Settings › Secrets and variables › Actions › **New repository secret**. Name: `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`. Value: the key.
3. The next push builds with it. The deploy after that one is the first that open pages don't notice.

The dashboard, storefront, tallaby.com, Admin, talent and partners images read it as a build secret. Without it they build as before.

## Good to know

- It also encrypts the values a page sends back to the server. Keep it out of chats, docs and `NEXT_PUBLIC_*`.
- If it leaks, replace it. Pages open during the next deploy then break once, as they do today.
- A page still breaks when its action was renamed, moved or removed in that deploy. The dashboard then asks the seller to refresh and keeps what they typed.
