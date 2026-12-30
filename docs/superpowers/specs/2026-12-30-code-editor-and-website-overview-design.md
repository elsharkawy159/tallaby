# Code Editor like VS Code, and the Website overview (F-119i, F-119j)

Owner request and approval 2026-12-30: "Go with Monaco. Build the overview page, then the Monaco editor; phones keep today's editor."

## Why

Developers know VS Code. The Code Editor should work the way their hands already do. Sellers should reach an editor in one press, and see what is live and what is not.

## Website overview (F-119i)

- **Edit website** opens Drag & Drop. The arrow beside it offers **Edit with AI** and **Edit code**, each only while it is on for the store. The page that asked how to edit is gone; `/editor` always opens Drag & Drop.
- The preview has **Draft** and **Published** tabs while something is unpublished, Draft first. With nothing unpublished there are no tabs.
- «إدارة موقعك» is removed. Domain stays as a link in the top card, because it is a setting and not in the Online store menu. Version history takes the full width.
- **Draft frame:** the signed "Preview on my store" link, asked for each time the frame is shown. Its cookie is partitioned, so it works inside the dashboard. A browser without partitioned cookies shows the live site in both tabs.
- **Published frame:** adds `?tallaby_view=live`. Both frames share one cookie jar, so the storefront's `proxy.ts` drops the preview cookie for that request. The parameter can only turn a preview off.

## Code Editor (F-119j)

- **Layout:** icon bar, Explorer or Search, tabs, file path, editor with minimap, preview on the side (resize or collapse), problems, status bar. Left to right in Arabic too, with Arabic labels.
- **Menus:** File, Edit, Selection, View, Go, Help. **Command list** (`F1`, `Ctrl Shift P`) and **quick open** (`Ctrl P`; `>` commands, `%` text, `@` symbols, `:` line, `?` help).
- **Shortcuts:** VS Code's own. A browser keeps `Ctrl W`, `Ctrl N` and `Ctrl Tab`, so closing a tab is `Alt W`.
- **Options:** format, auto save, word wrap, font size, minimap. Colours: Light, Dark, Grey. Kept on the device.
- **Phones** (under 1024 px) keep the CodeMirror editor.
- **Folders (owner, 2026-12-30, second request):** `blocks`, `config`, `sections` (flat, by name), `snippets`, `templates` (one JSON list per page, in page order), under the store's name, with coloured folder icons, refresh, collapse all and Outline. Only the editor shows them (`ide-paths.lib.ts`): file ids, the server and the ZIP are unchanged. No `assets`, `layout` or `locales`: Tallaby has nothing to put in them.
- **Unchanged:** saving, conflicts, problems, the preview and the rule against seller JavaScript.

## Approaches

| Way | For | Against |
| --- | --- | --- |
| **Monaco (picked by the owner)** | VS Code's own engine: the same keys, command list, minimap and multi-cursor | A heavy download, and not made for phones. So it loads only when the Code Editor opens on a computer |
| Extend CodeMirror | Light, one editor for every device | Only looks like VS Code; some keys and behaviour differ |

## Not in this change

Seller JavaScript, a terminal, extensions, Git, and the CodeMirror fields inside Drag & Drop.
