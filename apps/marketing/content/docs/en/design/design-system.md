---
title: Brand & style
description: Change your Tallaby store's colors, fonts, corners, spacing and motion in one place, and every section changes.
order: 20
updated: 2026-12-15
keywords: [لوجو, الشعار, تغيير اللون, الألوان, logo, colors, fonts, الخطوط]
sources:
  - packages/store-sections/src/config/schema.ts
  - packages/store-sections/src/core/theme.ts
  - packages/store-editor/src/panels/brand-panel.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/design/design.client.tsx
---

Brand & style in Tallaby is the set of values your whole store takes its look from: colors, fonts, corners, spacing and motion. Change a value once and it changes in every section and page.

## What does it hold?

| Part | What you set |
| --- | --- |
| **Brand** | Logo, favicon and banner photos or videos |
| **Colors** | Main color, highlight, backgrounds, text and lines |
| **Fonts** | A heading font and a text font for each language |
| **Buttons & corners** | How round buttons, cards and images are |
| **Page layout** | Page width and the space between sections |
| **Loading screen** | An image or color while the website first opens |

## Change it

1. Open **Online store › Brand & style**.
2. Pick a part (on a phone, from the list at the top), change what you want and watch the preview.
3. Press **Save draft**, then **Publish**.

**Publish** here puts everything in your website draft live. The brand and the loading screen each have their own save button, and show on your store right away.

The same colors and fonts are in the editor under **Brand**, along with motion: sections appearing on scroll, their speed and intensity.

## Can a banner be a video?

Yes. Under **Store banner**, upload an MP4 video (up to 50 MB) instead of a photo. It plays on its own, muted and on repeat, at the top of your home page. It shows as soon as you press save. Some top sections, such as a slideshow, show photos only: then **Store banner** has no video option.

## How does a change reach every section?

A section doesn't store a color, it stores its role. A button uses the “main color”, so changing it changes every button. Tallaby picks white or dark text on top so it stays clear.

If you give an element a custom color in the editor, it stops following Brand & style.

## Choose colors and fonts that work

- Start with a color from your logo, and keep the highlight for offers only.
- A light background with dark text is easier to read on a phone.
- Use a distinctive heading font and a simple text font. The Arabic fonts work for English too.
- Try a long product name in both languages before you publish.

## What next

- [Header and footer](/design/header-and-footer)
- [Publish and restore a version](/design/publish-and-restore)
