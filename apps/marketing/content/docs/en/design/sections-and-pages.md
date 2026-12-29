---
title: Sections and pages in the editor
description: Add ready-made sections to your Tallaby store's pages, reorder them, and create a new page in the editor.
order: 40
updated: 2026-12-29
sources:
  - packages/store-editor/src/panels/add/section-library.client.tsx
  - packages/store-editor/src/panels/pages-panel.client.tsx
  - packages/store-sections/src/config/schema.ts
---

Every page in your Tallaby store is a stack of sections, and every section is made of elements such as a heading, photo and button. You add sections and create pages in the [editor](/design/drag-and-drop).

## Add a section

1. Open **Add › Sections** and choose a category.
2. Press **Preview** to see the section.
3. Drag it to its place, or press it to add it after the selected section.

Sections for products, categories and reviews show your store's real data. To build your own section, open **Add › Elements** and drag elements onto the page.

## Reorder and edit

- Drag the section on the page or in **Layers**.
- Use **Duplicate** to copy it, and **Delete** to remove it.
- Under **Style**, change its colors and spacing, and pick its animation from small moving previews.

## Motion

Some sections have a **Motion** group in their settings:

- **Entrance**: how the section appears when it scrolls into view: **None**, **Rise**, **Fade**, **Blur**, **Scale**, **Reveal** or **Word by word**.
- **On scroll**: the photo moves as the page scrolls: **Parallax**, **Zoom** or **Fade out**. Only some sections have it.

It plays once, and nothing moves for shoppers whose phone asks for less motion. To stop all motion, turn off sections appearing on scroll under **Brand**.

## Create a page

1. Open **Pages**, enter the **Name** and **Address**, then press **Create page**.
2. Choose a ready-made design, or **Start from blank**.
3. Add a link to it in the [header or footer](/design/header-and-footer).

For its name, address and how it shows in search, see [Pages](/content/pages).

## Limits

Up to 50 pages on a website, and 80 sections on a page. The home page can't be deleted.

## What next

- [The product page](/design/product-page)
- [Header and footer](/design/header-and-footer)
