---
title: Header and footer
description: Control the top and bottom of your Tallaby store: logo, menu, announcement bar, columns and colours, on computers and phones.
order: 50
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/pages/chrome/header-settings.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/pages/chrome/footer-settings.client.tsx
  - packages/store-sections/src/config/chrome-design.ts
---

The header is the top of your Tallaby store and the footer is the bottom, and every page shares them. Open **Store design › Header & footer**, change what you want beside the live preview, press **Save**, then [publish](/design/publish-and-restore).

## Change the design

Press **Pick a ready-made design** and choose one. It shows your store's name and colours, and your settings stay. **Back to theme settings** removes your changes.

## Header settings

| Setting | What you control |
| --- | --- |
| **Logo** | The image, its height on computers and on phones, and your store's name beside it |
| **Announcement bar** | Up to 5 messages, a link, moving text, colours, and the device it shows on |
| **Menu** | Links, categories with their sub-categories, brands and drop-downs |
| **Icons** | Search, wishlist and customer account on computers and on phones, plus the language switch and dark mode button |
| **Colours and space** | Background, text, height and full screen width |
| **When scrolling down** | The header hides and comes back, always stays, or isn't fixed |
| **Phone menu** | All categories, all brands, and the order and names of the links |
| **Bottom bar on phones** | The quick buttons at the bottom of the screen |

### Build your menu

1. Open **Menu** and choose **Your own menu**. It starts with your theme's links.
2. Press **Add to the menu** and choose a link, a category, all categories, a brand or all brands.
3. Drag the items to reorder them.
4. Open an item to rename it, add drop-down links or make it stand out.

**All categories** and **All brands** update by themselves. On phones, each category opens its sub-categories in place.

## Footer settings

- **Columns and links:** up to 5 columns of links, store categories, brands, contact details or text. Turn on **Columns open and close on phones** for a shorter footer.
- **Logo and about text**, **Social links and payment methods**, **Extra buttons**, **Colours and space** and the **Copyright line**.

## Edit the Liquid code

Press **Edit Liquid code** to open the header or footer file in the Code Editor. A header or footer made of elements is turned into code first, after you confirm. Then this page keeps only what works around your code, and **Back to the original design** brings every setting back.

## If something goes wrong

- **Visitors don't see the change:** save, then publish your website.
- **A column or menu item is missing:** the store has no brands or categories to show in it.
- **The language switch is off:** add a [second language](/design/languages).

## What next

- [Add and manage pages](/content/pages)
- [Edit the phone version](/design/phone-version)
- [Sections and pages](/design/sections-and-pages)
