import { describe, expect, it, vi } from "vitest";
import { AI_PHOTO_MAX_BYTES, cleanPhotoCard, drawsCategories, placeAiPhotoChoice, type AiPhotoDeps } from "./ai-photos.lib";

const BASE = "https://x.supabase.co";
const slot = { kind: "setting" as const, sectionId: "s-1", settingId: "image" };
const category = { kind: "category" as const, categoryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" };
const deps = (patch: Partial<Omit<AiPhotoDeps, "host">> = {}) => {
  const host = { upload: vi.fn(async () => "a/b.jpg"), place: vi.fn(async () => ({ success: true as const, data: { src: "https://x/a.jpg", alt: "A" } })) };
  return { host, apply: vi.fn(() => true), exists: vi.fn(() => true), refreshCategories: vi.fn(), ...patch };
};
const file = (type = "image/png", size = 10) => ({ type, size, name: "a" }) as File;

describe("placeAiPhotoChoice", () => {
  it("a section's photo is one op; a category's is saved by the host and the canvas reloads", async () => {
    const d = deps();
    expect(await placeAiPhotoChoice(slot, { kind: "stock", id: "1" }, d)).toEqual({ ok: true });
    expect(d.host.place).toHaveBeenCalledWith({ photo: { kind: "stock", id: "1" } });
    expect(d.apply).toHaveBeenCalledWith({ op: "set_section_settings", sectionId: "s-1", values: { image: "https://x/a.jpg" } });
    expect(await placeAiPhotoChoice(category, { kind: "file", file: file() }, d)).toEqual({ ok: true });
    expect(d.host.place).toHaveBeenLastCalledWith({ photo: { kind: "media", path: "a/b.jpg" }, categoryId: category.categoryId });
    expect(d.apply).toHaveBeenCalledTimes(1);
    expect(d.refreshCategories).toHaveBeenCalledTimes(1);
  });

  it("says why it can't, and stores nothing for a place that is gone or a file that can't be used", async () => {
    const gone = deps({ exists: () => false });
    expect(await placeAiPhotoChoice(slot, { kind: "stock", id: "1" }, gone)).toEqual({ ok: false, error: "gone" });
    expect(gone.host.place).not.toHaveBeenCalled();
    const d = deps();
    expect(await placeAiPhotoChoice(slot, { kind: "file", file: file("image/gif") }, d)).toEqual({ ok: false, error: "type" });
    expect(await placeAiPhotoChoice(slot, { kind: "file", file: file("image/png", AI_PHOTO_MAX_BYTES + 1) }, d)).toEqual({ ok: false, error: "tooLarge" });
    expect(d.host.upload).not.toHaveBeenCalled();
    d.host.upload.mockRejectedValue(new Error("offline"));
    expect(await placeAiPhotoChoice(slot, { kind: "file", file: file() }, d)).toEqual({ ok: false, error: "generic" });
    expect(await placeAiPhotoChoice(slot, { kind: "stock", id: "1" }, deps({ apply: () => false }))).toEqual({ ok: false, error: "gone" });
    const refused = deps();
    refused.host.place.mockResolvedValue({ success: false, error: "somethingNew" } as never);
    expect(await placeAiPhotoChoice(slot, { kind: "stock", id: "1" }, refused)).toEqual({ ok: false, error: "generic" });
  });
});

describe("cleanPhotoCard", () => {
  const good = { kind: "stock", id: "12", thumbUrl: "https://images.pexels.com/a.jpg", alt: "", photographer: "Sam", pageUrl: "https://www.pexels.com/p/" };
  const media = { kind: "media", path: "s/t/a.jpg", thumbUrl: `${BASE}/storage/v1/object/public/store-media/s/t/a.jpg` };
  it("keeps known places and photos only", () => {
    const bad = [
      { ...good, thumbUrl: "https://evil.example/a.jpg" },
      { ...good, thumbUrl: "https://images.pexels.com.evil.example/a.jpg" },
      { ...good, id: "../1" },
      { ...media, thumbUrl: "https://evil.example/a.jpg" },
      { ...media, path: "../a.jpg" },
      null,
    ];
    const card = cleanPhotoCard({ part: "page", pageId: "nope", places: [{ slot, label: "Hero", photos: [good, media, ...bad] }, { slot: { kind: "setting", sectionId: "<x>", settingId: "a" }, photos: [good] }, { slot: { kind: "category", categoryId: "1" } }, 5] }, BASE);
    expect(card).toEqual({ part: "page", pageId: null, places: [{ slot, label: "Hero", photos: [good, media] }] });
    expect(cleanPhotoCard({ places: [{ slot, photos: [{ ...good, pageUrl: "javascript:alert(1)" }] }] }, BASE)!.places[0]!.photos[0]).toMatchObject({ pageUrl: "https://www.pexels.com/" });
  });
  it("is null for anything else", () => {
    for (const value of [null, "x", {}, { places: [] }, { places: [{}] }]) expect(cleanPhotoCard(value, BASE)).toBeNull();
  });
});

it("knows a code element that lists categories", () => {
  expect(drawsCategories({ file: '{% schema %}{"settings":[{"type": "collection_list"}]}{% endschema %}' })).toBe(true);
  expect(drawsCategories({ file: '{"type":"product_list"}' })).toBe(false);
});
