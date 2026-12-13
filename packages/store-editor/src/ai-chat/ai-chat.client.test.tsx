import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { AiChat } from "./ai-chat.client";
import { AiChatEscalateButton } from "./ai-chat-escalate.client";
import { createAiChatStore } from "./ai-chat.store";
import type { AiChatMessage } from "./ai-chat.types";

type View = { lines: string[] };

function render(node: ReactNode, locale: "en" | "ar" = "en") {
  return renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      {node}
    </NextIntlClientProvider>,
  );
}

function chatWith(messages: AiChatMessage<View>[], pending = false, marker?: unknown) {
  const chat = createAiChatStore<View>({
    transport: async () => {},
    onResult: () => ({ text: "" }),
    canUndo: (m) => m === marker,
  });
  chat.store.setState({ messages, pending });
  // Server rendering reads the initial state (useSyncExternalStore's server snapshot).
  chat.store.getInitialState = chat.store.getState;
  return chat;
}

describe("<AiChat>", () => {
  it("shows the empty title and the starting suggestions", () => {
    const html = render(<AiChat store={chatWith([])} suggestions={["Add an FAQ"]} creditsHref="/plan" />);
    expect(html).toContain("What do you want to change?");
    expect(html).toContain("Add an FAQ");
    expect(html).toContain('dir="ltr"');
  });

  it("streams: the text, the step line and Stop", () => {
    const html = render(
      <AiChat
        store={chatWith(
          [
            { id: "u", role: "user", text: "bigger title" },
            { id: "a", role: "assistant", text: "Making it", status: "streaming", step: "writing" },
          ],
          true,
        )}
        creditsHref="/plan"
      />,
    );
    expect(html).toContain("Making it");
    expect(html).toContain("Writing…");
    expect(html).toContain('aria-label="Stop"');
    expect(html).toContain('aria-live="polite"');
  });

  it("a finished reply shows Done, the extra lines, credits, Undo and follow-ups", () => {
    const marker = {};
    const html = render(
      <AiChat
        store={chatWith(
          [
            { id: "u", role: "user", text: "x" },
            { id: "a", role: "assistant", text: "All set.", status: "done", step: null, view: { lines: ["Title made bigger"] }, creditsUsed: 2, undoMarker: marker, suggestions: ["Make it red"] },
          ],
          false,
          marker,
        )}
        renderExtra={(view) => <ul>{view.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
        creditsHref="/plan"
      />,
    );
    for (const text of ["All set.", "Done", "Title made bigger", "Used 2 AI credits", "Undo", "Make it red"]) expect(html).toContain(text);
  });

  it("errors: the shared text, the credits link, and the page's own text", () => {
    const store = chatWith([
      { id: "e1", role: "error", error: "aiNoCredits" },
      { id: "e2", role: "error", error: "unknownCode" },
      { id: "e3", role: "error", error: "actionExpired" },
      { id: "n", role: "notice", notice: "stopped" },
    ]);
    const html = render(<AiChat store={store} creditsHref="/plan" errorText={(e) => (e === "actionExpired" ? "Expired." : null)} />);
    expect(html).toContain("You&#x27;ve used all your AI credits.");
    expect(html).toContain('href="/plan"');
    expect(html).toContain("Something went wrong.");
    expect(html).toContain("Expired.");
    expect(html).toContain("Stopped. Nothing was changed.");
  });

  it("is right-to-left in Arabic, and read-only hides the box", () => {
    const html = render(<AiChat store={chatWith([{ id: "u", role: "user", text: "مرحبا" }])} creditsHref="/plan" readOnly />, "ar");
    expect(html).toContain('dir="rtl"');
    expect(html).not.toContain("<textarea");
  });

  it("every aiChat key exists in both languages", () => {
    const keys = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys(ar.storeEditor.aiChat).sort()).toEqual(keys(en.storeEditor.aiChat).sort());
  });
});

describe("<AiChat renderUserExtra>", () => {
  it("shows what the seller's message kept under its text, and nothing without it", () => {
    const store = chatWith([{ id: "u", role: "user", text: "use this photo", extra: ["hero.jpg"] }]);
    const html = render(<AiChat store={store} creditsHref="/plan" renderUserExtra={(extra) => <span>{`file:${(extra as string[]).join(",")}`}</span>} />);
    expect(html).toContain("use this photo");
    expect(html).toContain("file:hero.jpg");
    expect(html.indexOf("use this photo")).toBeLessThan(html.indexOf("file:hero.jpg"));
    expect(render(<AiChat store={store} creditsHref="/plan" />)).not.toContain("file:");
  });
});

describe("<AiChatEscalateButton>", () => {
  const view: View = { lines: [] };
  const done = (v: View): AiChatMessage<View> => ({ id: "a", role: "assistant", text: "Could not", status: "done", step: null, view: v });

  it("shows its price under the newest finished reply, in both languages", () => {
    const chat = chatWith([{ id: "u", role: "user", text: "x" }, done(view)]);
    expect(render(<AiChatEscalateButton chat={chat} view={view} points={12} />)).toContain("Try with the stronger AI (12 points)");
    expect(render(<AiChatEscalateButton chat={chat} view={view} points={12} />, "ar")).toContain("جرّب بذكاء اصطناعي أقوى (12 نقطة)");
  });

  it("hides under an older reply, while a turn runs, and for a bad price", () => {
    const first: View = { lines: [] };
    const older = chatWith([done(first), { id: "u2", role: "user", text: "y" }, { ...done({ lines: [] }), id: "b" }]);
    expect(render(<AiChatEscalateButton chat={older} view={first} points={12} />)).toBe("");
    expect(render(<AiChatEscalateButton chat={chatWith([done(view)], true)} view={view} points={12} />)).toBe("");
    expect(render(<AiChatEscalateButton chat={chatWith([done(view)])} view={view} points={0} />)).toBe("");
  });
});
