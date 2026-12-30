---
title: Download and upload theme files
description: Take your store's design as a ZIP, edit it on your computer, and upload it to the same store or another one.
order: 3.5
group: Guides
updated: 2026-12-30
sources:
  - packages/lib/src/store-sites/theme-package.lib.ts
  - packages/lib/src/store-sites/theme-package.server.ts
  - packages/store-editor/src/ide/ide-theme.client.tsx
  - packages/store-editor/src/messages/en.json
---

In the **Code Editor**, press **Theme files** above the file list. **Download ZIP** gives you the store's design as files. **Upload ZIP** puts a design into your draft. Visitors see nothing until you press **Publish**.

## Edit on your computer

1. Open **Online store › Overview**, press the arrow beside **Edit website**, then **Edit code**.
2. Press **Theme files**, then **Download ZIP**.
3. Unzip it, and edit the files in any code editor.
4. Zip the folder again.
5. Press **Theme files**, then **Upload ZIP**.
6. Read what will change, then press **Use in my draft**.
7. Check the preview, then press **Publish**.

You can upload the same ZIP to another store.

## The folders

The ZIP keeps each page in its own folder. The Code Editor shows the same files in `sections` and `templates`.

| Path | What is in it |
| --- | --- |
| `tallaby.json` | The format, and the language your texts are written in first |
| `theme/theme.json` | Colours, fonts and spacing |
| `parts/` | `header`, `footer` and `product-card.liquid` |
| `parts/_parts.json` | The settings of the parts made with code |
| `pages/home/`, `pages/…/` | One file for each section of the page |
| `pages/…/_page.json` | The page's address and name, the order of its sections and their settings |

A section is a `.liquid` file, in the format of [the section file](/code/section-file). A Drag & Drop section is a `.json` file.

## Start from nothing

You don't need every file. This ZIP is enough to change the home page and add a new page:

```text
my-theme/
  pages/home/01-hero.liquid
  pages/home/02-products.liquid
  pages/size-guide/table.liquid
```

Without `_page.json`, sections follow the order of their file names, and the folder's name is the page's address.

## What an upload changes

- A page with the same address is replaced. A page that isn't in the store is added.
- A page that isn't in the ZIP stays as it is.
- The header, footer, product card and colours change only if their files are in the ZIP.
- Products, orders, settings and saved blocks never change.

If a file has a problem, nothing changes. You see the file, the line and the reason.

## Undo

Press **Undo** in the message after the upload. Later, use the undo in the store's template gallery. It brings back the draft from before the upload, so changes you made after it go too.

## Limits

| What | Limit |
| --- | --- |
| The ZIP | 900 KB |
| Files | 400 |
| Code in all files | 3 MB |
| One file | 512 KB |

JavaScript is never used, and the [limits page](/code/security-and-limits) explains why. Photos, videos and fonts can't come in the ZIP: upload photos to your media library and use their links.
