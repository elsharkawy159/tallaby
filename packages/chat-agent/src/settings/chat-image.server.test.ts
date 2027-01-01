import { beforeEach, describe, expect, it, vi } from "vitest";
import { chatSettingsSchema, CHAT_IMAGE_MAX_BYTES, DEFAULT_CHAT_SETTINGS } from "./settings.dto";

const upload = vi.fn(async (_path: string, _bytes: Uint8Array, _options: { contentType: string }) => ({ error: null as { message: string } | null }));
vi.mock("@workspace/db/supabase/service", () => ({ getServiceClient: () => ({ storage: { from: () => ({ upload }) } }) }));
const { saveChatImage } = await import("./chat-image.server");

const scope = { accountId: "a0000000-0000-4000-8000-000000000001", siteId: "b0000000-0000-4000-8000-000000000001" };
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);

describe("saveChatImage", () => {
  beforeEach(() => upload.mockClear());

  it("keeps the image under the site's id, in a name the settings accept", async () => {
    const saved = await saveChatImage(scope, png);
    expect(saved).toEqual({ ok: true, path: expect.stringMatching(new RegExp(`^chat/${scope.siteId}/[0-9a-f-]{36}\\.png$`)) });
    expect(upload.mock.calls[0]![2].contentType).toBe("image/png");
    expect(chatSettingsSchema.safeParse({ ...DEFAULT_CHAT_SETTINGS, image: saved.ok && saved.path }).success).toBe(true);
  });

  it("refuses what isn't an image, whatever it is called, and a big one", async () => {
    expect(await saveChatImage(scope, new TextEncoder().encode("<svg onload=alert(1)>"))).toEqual({ ok: false, error: "not_an_image" });
    expect(await saveChatImage(scope, new Uint8Array(CHAT_IMAGE_MAX_BYTES + 1))).toEqual({ ok: false, error: "too_big" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("never takes another address as an image", () => {
    for (const image of ["https://evil.example/x.png", "chat/../logos/x.png", "logos/a/b.png", ""]) expect(chatSettingsSchema.safeParse({ ...DEFAULT_CHAT_SETTINGS, image }).success, image).toBe(false);
  });
});
