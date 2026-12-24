# Edit with AI: its own simple page, and the gaps fixed (ROADMAP F-153)

Owner, 2026-12-25: "make separated edit with AI page, to be simple just for editing website with AI like we have in the past, chat on side and the store preview on the other side, and find the gaps of edit with AI and fix them, make it very professional and advanced".

This reverses the part of F-146g that opened the full Drag & Drop editor from the "Edit website with AI" card. Drag & Drop keeps its own AI chat.

## Page

`/stores/<id>/editor/ai`: the chat on the start side, the store preview on the other. The chooser's "Edit website with AI" card and the top bar's switch open it. The preview is a preview: hover outlines a section, a click selects the whole section for the chat. No drag, toolbars, "+", pop-over, typing on the page or right-click menu.

Approaches: (1) turn the existing AI layout back on and make its canvas pick-only (**chosen**: same drafts, save, publish and undo as the editor); (2) a new page with an iframe of the storefront preview (rejected: a second save path, no instant undo, slower); (3) keep the chat inside Drag & Drop (rejected: what the owner asked to change).

## Gaps found in the code, and the fix

| # | Gap | Fix |
|---|---|---|
| 1 | A whole-page request ("improve my homepage") can't edit Liquid sections, and every section is Liquid since F-146 | Page scope shows each Liquid section's settings and blocks (not its file) in the same 32 KB budget; only the settings ops are allowed on them |
| 2 | "Make it bigger" after a change has no target: the router gets no history | The client sends where the last change went (`lastTarget`); code uses it for a follow-up that names nothing, and the router gets it with the recent chat |
| 3 | The AI never sees attached photos, only their links | Up to 3 of the turn's photos go to the model at low resolution, as a photo to use or a look to follow |
| 4 | The box takes 2,000 characters, the engine silently cuts at 1,500 | The engine's cap is 2,000 |
| 5 | Only the open page can be edited ("change the title on the About page") | Code finds the page named in the request; the preview opens it |
| 6 | A request with several parts does one and drops the rest silently | The reply says what is left and offers it as the first follow-up |
| 7 | Store staff with website access get a 404 in this chat | Same access rule as the editor (`website.manage`); products, settings and shipping need their own permission |
| 8 | After an error the seller types the request again | "Try again" on errors that can pass |
| 9 | The message box is locked while the AI works | The seller can write the next message; it is sent when they press Send after the turn |
| 10 | Screenshots can't be pasted | Paste a photo into the box |
| 11 | Undo only for the newest change | "Go back to before this" on older replies while the editor still has that step |
| 12 | The chat is lost when the tab closes | Kept per store in this browser for 30 days |
| 13 | On a phone the seller can't see that something changed | "See the change" under the reply opens the preview at it |

## Rules kept

- Drafts only; the seller's Publish is unchanged. One undo step per turn.
- Tenant checks and id checks on the server for every input (`lastTarget` and the page are ids checked against the saved drafts).
- Prices, caps and refunds unchanged. No migration. Still behind the `editor_agent` switch.
- Every string in ar and en; RTL; keyboard; 360 px and up.

## Not in this change

Turning the switch on for sellers, server-stored chat history, image generation, publishing from the chat.
