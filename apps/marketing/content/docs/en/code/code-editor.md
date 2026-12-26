---
title: The Code Editor
description: Open your store as files, edit with a live preview, fix problems, convert a section to code and publish.
order: 3
group: Guides
updated: 2026-12-26
sources:
  - packages/store-editor/src/ide/ide.client.tsx
  - packages/store-editor/src/ide/site-tree.lib.ts
  - packages/store-editor/src/ide/ide-dialogs.client.tsx
  - packages/lib/src/store-sites/site-files.lib.ts
  - packages/store-sections/src/code/from-tree/index.ts
  - packages/store-editor/src/messages/en.json
---

The **Code Editor** in Tallaby shows your store as files, with tabs, search, a list of problems and a live preview. Every file is a part of the same draft that **Drag & Drop** edits.

## The files

| Folder | What is in it |
| --- | --- |
| `theme` | `theme.json`: colours, fonts and spacing |
| `parts` | `header`, `footer` and `product-card`, shown on every page |
| `pages/home`, `pages/…` | One file for each section of the page, in page order |

A section made with code is a `.liquid` file. A section made with Drag & Drop is a `.json` file that holds its elements. Both can be edited, and both are checked when you save.

To work on your own computer, [download the files as a ZIP and upload them again](/code/theme-files).

## Edit and save

1. Press a file to open it in a tab. A dot on the tab means it has changes that aren't saved.
2. Type. The preview updates by itself, on a phone or a computer width and in both languages.
3. Press **Save**. Saving changes the draft, not the live store.
4. When the page is ready, press **Publish** in the top bar. [Publishing and restoring](/design/publish-and-restore) works as in the other two ways.

| Keys | What they do |
| --- | --- |
| `Ctrl S` | Save the file |
| `Ctrl Shift S` | **Save all** |
| `Ctrl P` | Go to a file by name |
| `Ctrl Shift F` | **Find in files**, with your unsaved changes |
| `Ctrl Space` | Suggestions for objects, filters, settings and attributes |

On a Mac use `⌘` instead of `Ctrl`, except for the suggestions.

## Problems

The line under the editor shows how many problems the open files have. Press it to see each one with its line, and press a problem to jump to it.

A file with problems isn't saved, and the preview keeps the last version that works.

## Add a section

Use the plus next to a page's folder, or **New section below** in a file's menu. The new file starts with a small working example. Its text settings are `title` and `text`, its colour is `accent`, and it has three blocks of the type `item`.

You can replace the whole file with your own. Two things to know:

- Saved values stay when the new file uses the same setting id. That is why the examples here use `heading` and not `title`.
- Blocks stay when the new file has a block type with the same name. Name yours `item` and the section starts with three of them, filled with your defaults.

## Convert to code

**Convert to code** in a file's menu rewrites a Drag & Drop section as a Liquid file that looks the same. Texts, photos and links stay editable in Drag & Drop, and the design is edited in the code.

- The header and footer can be converted too. The original product card can't: choose **Replace with new code** and start from a ready example.
- If something would be lost, the editor refuses and says why.
- **Back to original** brings back the old header, footer or product card.

## When two people edit

The tab tells you when the same file was changed somewhere else. Press **Compare** to see both versions, then choose **Keep mine** or **Use the newer one**.
