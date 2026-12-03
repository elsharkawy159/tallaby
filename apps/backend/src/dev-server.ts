import { serve } from "@hono/node-server";
import { app } from "./api/hono-app";
import { mcpApp } from "./mcp/http";
import { isRestPath, restApp } from "./rest/http";
import { isMcpPath } from "./vercel-entry";

const port = Number(process.env.PORT) || 4000;

serve(
  {
    fetch: (request) => {
      const { pathname } = new URL(request.url);
      if (isMcpPath(pathname)) return mcpApp.fetch(request);
      return isRestPath(pathname) ? restApp.fetch(request) : app.fetch(request);
    },
    port,
  },
  (info) => {
    console.log(`Backend listening on http://localhost:${info.port} (public API at /v1, MCP at /mcp)`);
  }
);
