---
title: The Code Editor
description: Open your store as files, edit with a live preview, fix problems, convert a section to code and publish.
order: 3
group: Guides
updated: 2026-12-30
sources:
  - packages/store-editor/src/ide/ide.client.tsx
  - packages/store-editor/src/ide/ide-workbench.client.tsx
  - packages/store-editor/src/ide/ide-commands.lib.ts
  - packages/store-editor/src/ide/ide-prefs.lib.ts
  - packages/store-editor/src/ide/site-tree.lib.ts
  - packages/store-editor/src/ide/ide-paths.lib.ts
  - packages/store-editor/src/ide/ide-dialogs.client.tsx
  - packages/lib/src/store-sites/site-files.lib.ts
  - packages/store-sections/src/code/from-tree/index.ts
  - packages/store-editor/src/messages/en.json
---

The **Code Editor** in Tallaby shows your store as files, with tabs, search, a list of problems and a live preview. Every file is a part of the same draft that **Drag & Drop** edits.

To open it, press the arrow beside **Edit website** on the website overview, then **Edit code**.

On a computer it looks and works like VS Code: the files on the left, the code in the middle and the preview on the right. Drag the line between two parts to resize them. On a phone it is a simpler editor, with the same files.

## The files

| Folder | What is in it |
| --- | --- |
| `blocks` | Your saved blocks, if you have any |
| `config` | `theme.json`: colours, fonts and spacing |
| `sections` | `header`, `footer` and the sections of every page, by name |
| `snippets` | `product-card`, shown wherever products are listed |
| `templates` | One list for each page: its sections, in order |

A section made with code is a `.liquid` file. A section made with Drag & Drop is a `.json` file that holds its elements. Both can be edited, and both are checked when you save.

The home page is `templates/index.json`, and a page like "about" is `templates/page.about.json`. Move a line in the list to move the section, or add `"hidden": true` to hide it. Each section must stay in the list once: to delete one, use its own menu in `sections`.

**Outline**, under the files, lists the places in the open file. Press one to jump to it.

To work on your own computer, [download the files as a ZIP and upload them again](/code/theme-files). The ZIP has a folder for each page instead of `sections` and `templates`.

## Edit and save

1. Press a file to open it in a tab. A dot on the tab means it has changes that aren't saved.
2. Type. The preview updates by itself, on a phone or a computer width and in both languages.
3. Press **Save**. Saving changes the draft, not the live store.
4. When the page is ready, press **Publish** in the top bar. [Publishing and restoring](/design/publish-and-restore) works as in the other two ways.

## Shortcuts

These work on a computer. Every command is also in the menu at the top of the left bar, with its keys.

| Keys | What they do |
| --- | --- |
| `Ctrl P` | Go to a file by name |
| `Ctrl Shift P` or `F1` | **All commands** |
| `Ctrl S` | Save the file |
| `Ctrl Shift S` | **Save all** |
| `Ctrl F` | Find in the file |
| `Ctrl H` | Replace in the file |
| `Ctrl Shift F` | **Find in files**, with your unsaved changes |
| `Alt Shift F` | **Format file**: tidy its lines and spaces |
| `Ctrl /` | Turn lines into a comment, or back |
| `Ctrl D` | Select the next match |
| `Alt ↑` and `Alt ↓` | Move the line |
| `Ctrl G` | Go to a line |
| `Ctrl B` | Show or hide the side list |
| `Ctrl Shift V` | Show or hide the preview |
| `Alt W` | Close the file |
| `Ctrl Space` | Suggestions for objects, filters, settings and attributes |

On a Mac use `⌘` instead of `Ctrl`, except for the suggestions and **Go to line**.

In the `Ctrl P` box, start with `>` for commands, `%` for text in all files, `@` for a place in this file or `:` for a line number.

## Options

Press the gear at the bottom of the left bar. The options are kept on this device.

- **Colours:** Light, Dark or Grey.
- **Auto save:** saves to the draft a moment after you stop typing. A file with problems waits until you fix it.
- **Text:** word wrap, minimap and text size.

## Problems

The line under the editor shows how many problems the open files have. Press it to see each one with its line, and press a problem to jump to it.

A file with problems isn't saved, and the preview keeps the last version that works.

## Add a section

Press **Blank code section** above the files and choose the page, or use **New section below** in a file's menu. The new file starts with a small working example. Its text settings are `title` and `text`, its colour is `accent`, and it has three blocks of the type `item`.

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
