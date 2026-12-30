---
title: Edit your store with code
description: Ways to edit one draft. Drag & Drop, with or without AI, and the Code Editor, and when to use each one.
order: 1
group: Guides
updated: 2026-12-30
sources:
  - docs/superpowers/specs/2026-12-02-code-blocks-design.md
  - packages/store-editor/src/ide/ide.client.tsx
  - apps/dashboard/messages/en.json
  - packages/store-sections/src/code/render-code.server.tsx
---

A Tallaby store has one draft that you can edit in Drag & Drop or in the Code Editor. A change made in one shows in the other. Visitors see nothing until you press **Publish**.

Open **Online store › Overview**. **Edit website** opens **Drag & Drop**, and the arrow beside it has **Edit with AI** and **Edit code**. **UI Blocks** is not offered for now.

## Which way to use

| Way | What you do | Best for |
| --- | --- | --- |
| **Edit with AI** | Write what to change, and the AI changes it beside the chat | The easiest way to start |
| **Drag & Drop** | Move sections and change every element by hand. **Paste code** turns HTML into sections | Everyday edits, with no code |
| **Code Editor** | Open the store as files and edit HTML, Liquid and CSS | Developers |

You don't have to pick one for good. Write a section in the **Code Editor**, then let the seller change its texts and reorder the page in **Drag & Drop**. The switch between them is in the top bar.

## What you can change with code

- Any section on any page, including your own pages and the product page.
- The **header**, the **footer** and the **product card**. You can bring the original back at any time with **Back to original**.
- Colours, fonts and spacing, in the theme file.

## What stays as it is

- Cart, checkout, orders, account and sign-in pages. Your code never runs there, and they show a simple header and footer.
- The product's photos, options, price and buy buttons on the product page. You can add code sections around them.
- JavaScript. There is none in a store's code, and the [limits page](/code/security-and-limits) explains why and what to use instead.

## How a section works

A code section is one file with three parts: HTML with Liquid, a stylesheet and a schema. Liquid is a small language that puts your store's data into HTML. The schema lists the settings, so the seller can change texts, photos and products without opening the code.

Tallaby draws the section on the server, cleans the HTML, and keeps the CSS inside that section, so one section can't break another.

## What to read next

1. [Build your first section](/code/first-section), step by step.
2. [The section file](/code/section-file), the full format.
3. [Ready examples](/code/examples) to copy.
4. [Write a section with AI](/code/write-with-ai), if you'd rather describe it than type it.
