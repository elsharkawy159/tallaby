---
title: Publish and restore a version
description: Publish your Tallaby website changes or discard them, and restore a version you published before without touching your live store.
order: 100
updated: 2026-12-30
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/website-overview.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/_components/store-frame.client.tsx
  - packages/store-editor/src/shell/version-history-dialog.client.tsx
  - packages/store-editor/src/lib/pre-publish.lib.ts
  - packages/lib/src/store-sites/server.ts
---

Your Tallaby website has a draft you edit and a published version visitors see. Every publish saves a version you can go back to.

## Publish your changes

**Online store › Overview** shows your store in two tabs while you have unpublished changes: **Draft** is your changes, and **Published** is what visitors see.

Check the website with **Preview on store**, then press **Publish changes** in the editor or in **Online store › Overview**. Everything in the draft goes live together. You can't publish one page alone.

## Check before you publish

When you press **Publish** in the editor, it checks your site first: a button with no link, a missing photo, or sample text you haven't changed. If it finds one, it lists them. Press **Fix** to open that section, or **Publish anyway**. It also gives tips, like photos with no description or texts not translated yet. Tips never stop you from publishing.

## Discard what you haven't published

In **Overview**, press **Discard changes** and confirm. The draft goes back to what visitors see, and this can't be undone.

## Restore an earlier version

1. In the editor, press **Version history** in the top bar (on a phone: **More › Version history**). Or in **Overview**, scroll to **Version history**.
2. Press **Restore** next to the version and confirm. The version visitors see says **Live now**.
3. Check the draft, then press **Publish changes**.

What visitors see doesn't change until you publish. The editor shows your last 20 versions, in Cairo time.

## What a version doesn't bring back

Products, orders and settings, and the logo and banner photos saved under **Brand**. Pages you created after it stay in the draft.

## If publishing doesn't finish

- **“The website has a problem and couldn't be published”:** open the editor and check the highlighted sections.
- **“This website was changed elsewhere”:** reload the page.

## What next

- [Publish your store for the first time](/start/publish-your-store)
- [Choose a theme](/design/choose-a-theme)
