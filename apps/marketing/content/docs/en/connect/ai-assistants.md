---
title: Connect Claude or ChatGPT
description: Let Claude, ChatGPT, Claude Code or Cursor add and edit your products. The connection address, the steps and what to ask for.
order: 2
group: AI assistants
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/ai-assistants/ai-assistants.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/ai-assistants/assistant-logos.lib.ts
  - apps/dashboard/messages/en.json
  - apps/backend/src/mcp/tools/products.ts
---

Connect the AI assistant you already use to Tallaby, then ask it to add products, change prices or find what is running out. You choose the stores it can use. The connection uses MCP, a standard way for AI assistants to use other services.

## The connection address

It is the same for every store:

```text
https://mcp.tallaby.com/mcp
```

## Claude

1. Open Claude (claude.ai, or the desktop or phone app) and go to **Settings › Connectors**.
2. Press **Add custom connector**.
3. Name it Tallaby, paste the address, then press **Add**.
4. Press **Connect**. The Tallaby page opens: sign in, choose your stores and what Claude may do, then press **Allow**.
5. Open a new chat, turn on Tallaby from the tools menu (+), and ask what you need.

## ChatGPT

1. Open chatgpt.com, go to **Settings › Apps › Advanced settings** and turn on **Developer mode**.
2. Back in **Apps**, press **Create**.
3. Name it Tallaby, paste the address, choose **OAuth** for authentication, tick **I trust this application**, then press **Create**.
4. The Tallaby page opens: sign in, choose your stores and what ChatGPT may do, then press **Allow**.
5. In a chat, press **+ › Developer mode**, pick Tallaby, then ask what you need.

## Claude Code

Run this in your terminal:

```bash
claude mcp add --transport http tallaby https://mcp.tallaby.com/mcp
```

Then start Claude Code, type `/mcp`, choose **tallaby** and press **Authenticate**. Your browser opens the Tallaby page.

## Cursor

Open **Cursor Settings › MCP & Integrations › New MCP server**, or add this to `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "tallaby": {
      "url": "https://mcp.tallaby.com/mcp"
    }
  }
}
```

Press **Connect** next to tallaby, and the Tallaby page opens.

## What to ask for

Today the assistant works with **products and categories**. For example:

- "Add these five products. The photo links are below. Write the descriptions in Arabic and English and keep them as drafts."
- "Raise every price in Shoes by 10%, but show me the list first."
- "Which products have fewer than 5 left?"

It can't see or change orders, customers, your website's design or your wallet, even if you allow more on the Tallaby page. See [the full list of tools](/connect/ai-tools).

## Good to know

- **Photos have to be links.** Give it public `https` links to JPEG, PNG or WebP photos of up to 5 MB. A photo attached to the chat has no link.
- **A new product with a photo goes live at once.** Ask for drafts if you want to check first.
- **Keep the assistant's own "ask before running" option on.** Tallaby tells it to show you big changes first, and this option makes sure.
- The Claude and ChatGPT steps depend on your plan with them, and they may move their menus.

## Disconnect

Remove Tallaby from the assistant's connectors or apps. There is no list of connected assistants in the dashboard yet. Read [access and security](/connect/ai-access-and-security) for what happens to the access after that.
