import * as React from "react";
import { renderToReadableStream } from "react-dom/server.edge";
import { NextIntlClientProvider } from "next-intl";
import { vi } from "vitest";
import en from "@/messages/en.json";

// Some components are compiled with the classic JSX transform in tests.
vi.stubGlobal("React", React);

/** For tests: the English HTML of a node with async server components in it, once every part has loaded. */
export async function renderPage(node: React.ReactNode): Promise<string> {
  const errors: unknown[] = [];
  const page = React.createElement(NextIntlClientProvider, { locale: "en", timeZone: "Africa/Cairo", messages: en } as never, node);
  const stream = await renderToReadableStream(page, { onError: (error: unknown) => void errors.push(error) });
  await stream.allReady;
  const html = await new Response(stream).text();
  // Inside Suspense an error only leaves the fallback in the HTML.
  if (errors.length) throw errors[0];
  return html;
}
