---
title: Connect Claude or ChatGPT
description: Let Claude, ChatGPT, Cursor, VS Code and other AI tools look after your orders, products and stock. The address, the steps and what to ask.
order: 2
group: AI assistants
updated: 2026-12-30
keywords: [شات جي بي تي, chatgpt, claude, mcp]
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/ai-assistants/ai-assistants.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/apps/_settings/ai-assistants/assistant-logos.lib.ts
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/settings/connect-ai/page.tsx
  - apps/dashboard/messages/en.json
  - apps/backend/src/mcp/server.ts
  - apps/backend/src/mcp/prompts.ts
---

Connect the AI assistant you already use to Tallaby, then ask it to sum up your day, confirm orders, add products or change prices. You choose the stores it can use. The connection uses MCP, a standard way for AI assistants to use other services.

## The connection address

Copy it from **Store settings › Developers › Connect AI**. It is the same for every store:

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

## VS Code

1. Press **Ctrl+Shift+P** (**Cmd+Shift+P** on Mac) and choose **MCP: Add Server**.
2. Choose **HTTP**, paste the address, then name it tallaby.
3. The Tallaby page opens: sign in, choose your stores and permissions, then press **Allow**.
4. Open **Chat**, choose **Agent**, and ask what you need. Chat in VS Code needs GitHub Copilot.

## Other tools

Any tool that supports remote MCP servers with sign-in (OAuth) can connect. Open its MCP settings, add a remote (HTTP) server and paste the address. If it uses a settings file, start from the Cursor example above, and check the tool's help because some use a slightly different format.

## What to ask for

- "Sum up today and yesterday, and tell me what to do first."
- "Show me the new orders and confirm the ones I agree to."
- "Add these five products. The photo links are below. Write the descriptions in Arabic and English and keep them as drafts."
- "Raise every price in Shoes by 10%."
- "Which products have fewer than 5 left?"
- "Make a 15% coupon that ends on Friday."
- "Delivery to Giza is 60 now."

It also changes your contact details, social links, return policy, and the colours and fonts of your website draft. Claude and some other assistants show five ready-made tasks in their menu, such as **Daily briefing**. See [the full list of tools](/connect/ai-tools).

It can't touch your wallet or payouts, refund or cancel a paid order, publish your website, change your domain or delete anything forever.

## Good to know

- **Photos have to be links.** Give it public `https` links to JPEG, PNG or WebP photos of up to 5 MB. A photo attached to the chat has no link.
- **A new product with a photo goes live at once.** Ask for drafts if you want to check first.
- **Big changes are shown to you first.** More than 10 items, many prices at once, cancelling orders together, coupons, delivery prices and your contact details wait for your yes. Tallaby's own server holds them, whatever the assistant does.
- **Keep the assistant's own "ask before running" option on.** It also shows you the small changes.
- **Customer details are off** until you turn on **See customer details** on the Tallaby page.
- The Claude and ChatGPT steps depend on your plan with them, and they may move their menus.

## Disconnect

In the dashboard, open **Store settings › Developers › Connect AI** and press **Disconnect** next to the assistant. It loses its access at once. Read [access and security](/connect/ai-access-and-security) for what happens to the access after that.
