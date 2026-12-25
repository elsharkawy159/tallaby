import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { AI_PHOTO_ERRORS, type AiPhotoCard as Card } from "../lib/ai-photos.lib";
import { AiPhotoCard } from "./ai-photo-card.client";

const card: Card = {
  part: "page",
  pageId: null,
  places: [
    { slot: { kind: "category", categoryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }, label: "شنط", photos: [{ kind: "stock", id: "1", thumbUrl: "https://images.pexels.com/1.jpg", alt: "Leather bag", photographer: "Sam", pageUrl: "https://www.pexels.com/photo/1/" }] },
    { slot: { kind: "node", sectionId: "s", nodeId: "n" }, label: "Hero", photos: [] },
  ],
};
const render = (locale: "ar" | "en", readOnly = false) =>
  renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ar} timeZone="Africa/Cairo">
      <AiPhotoCard card={card} onPlace={async () => ({ ok: true })} readOnly={readOnly} />
    </NextIntlClientProvider>,
  );

describe("<AiPhotoCard>", () => {
  it("shows photos as named buttons, the credit, and an upload for every place", () => {
    const html = render("en");
    expect(html).toContain('aria-label="Use: Leather bag"');
    expect(html).toContain('href="https://www.pexels.com/photo/1/"');
    expect(html).toContain("Photos provided by Pexels");
    expect(html.split("Upload your photo").length - 1).toBe(2);
    expect(html).toContain("as soon as you choose it");
  });
  it("reads in Arabic, with a text for every error", () => {
    expect(render("ar")).toContain("ارفع صورتك");
    expect(render("ar")).not.toContain("storeEditor.");
    for (const messages of [ar, en]) expect(Object.keys(messages.storeEditor.aiChat.photos.errors).sort()).toEqual([...AI_PHOTO_ERRORS].sort());
  });
  it("can't be used in a read-only store", () => expect(render("en", true).split("<button").slice(1).every((b) => b.slice(0, 400).includes("disabled"))).toBe(true));
});
