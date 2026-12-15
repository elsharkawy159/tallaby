---
title: UI Blocks
description: Paste a page from ChatGPT or any HTML, turn it into sections, save your own blocks and replace the header, footer or product card.
order: 2
group: Guides
updated: 2026-12-15
sources:
  - packages/store-editor/src/ui-blocks/ui-blocks.client.tsx
  - packages/store-editor/src/blocks/paste-code-dialog.client.tsx
  - packages/store-sections/src/code/import/types.ts
  - packages/lib/src/store-sites/blocks.lib.ts
  - packages/store-editor/src/messages/en.json
---

> **UI Blocks is not offered for now.** To turn HTML into sections, use **Paste code** in [Drag & Drop](/design/drag-and-drop). The steps below are for when it comes back.

**UI Blocks** in Tallaby turns an HTML page into sections of your store. You paste the code, check how it looks, and add it. Then you change its texts, photos and links like any other section.

## Paste a page from ChatGPT

1. In **UI Blocks**, write what you want in the box, then press **Copy prompt**.
2. Send the prompt to ChatGPT, or to Claude or Gemini.
3. Copy the whole code block it writes.
4. Press **Paste code**, paste it, then press **Convert code**. You can also choose an `.html` or `.txt` file.
5. Tick the sections you want. The header and footer of the page start unticked, because your store already has its own.
6. Choose the products: the product for the buy buttons, and whether product cards show your store's products.
7. Press **Add sections**, check the page on a phone, then **Publish**.

## What we change in the code

| In the page | In your store |
| --- | --- |
| Texts, photos and links | Become fields you edit from **Edit text & images** |
| Product cards with a photo and a price | Can show your real products |
| Buy and add to cart buttons | Work with your store's cart |
| JavaScript | Removed |
| Forms | The text stays and the fields go. Add a form from **Forms** in its place |
| Fonts from outside | Your store's font shows instead |

## Limits of one paste

- Up to 512 KB of code, 20 sections, 5,000 elements and 100 levels of nesting.
- React code isn't accepted. Ask for the same page in one HTML file.

## Replace the header, footer or product card

Under **On every page**, press **Change** next to the part. You can paste code, or **Start from a ready design** that already has your logo, pages and cart.

- To replace the product card, paste a list with two cards or more. Every product list then uses that design with your products.
- Links inside a pasted header stay as written, so a new page isn't added to it by itself. A header from the ready design follows your pages.
- **Back to original** puts your old part back. Copy your code first if you want to keep it.

## My Blocks

Open a section's menu and choose **Save to My Blocks**. Press the saved copy to add it to any page of this store. Each page keeps its own copy.

## When to open the Code Editor

UI Blocks accepts plain HTML only. To paste a section file with Liquid and a schema, choose **Edit code** from the section's menu and read [the Code Editor](/code/code-editor).
