import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * A campaign from the email editor against a real database (ROADMAP.md F-198):
 * the design is saved, scoped to its own store and rendered under the store's
 * name only. Resend is mocked; no request leaves. Runs only when
 * TEST_DATABASE_URL is set. Needs 0236.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const sendEmail = vi.hoisted(() => vi.fn<() => Promise<{ id: string }>>(async () => ({ id: "mail" })));
vi.mock("../resend", async (original) => ({ ...(await original<object>()), sendEmail }));

describe.skipIf(!TEST_DATABASE_URL)("store campaign email (integration)", { timeout: 60_000 }, () => {
  type Shop = { sellerId: string; storeId: string; productId: string; couponId: string; picture: string };
  const shop = (): Shop => {
    const [sellerId, storeId] = [randomUUID(), randomUUID()];
    return { sellerId, storeId, productId: randomUUID(), couponId: randomUUID(), picture: `${sellerId}/${storeId}/${randomUUID()}.png` };
  };
  const own = shop();
  const other = shop();
  const load = async () => ({
    ...(await import("@workspace/db")),
    lib: await import("@workspace/lib/email-campaigns"),
    campaigns: await import("@workspace/lib/email-campaigns/server"),
    mail: await import("./store-campaign-email"),
  });
  const rows = async (query: unknown) => [...((await (await load()).db.execute(query as never)) as unknown as Iterable<Record<string, unknown>>)];

  const create = async (s: Shop, label: string) => {
    const { sql } = await load();
    const name = `sce-${s.sellerId.slice(0, 8)}`;
    const email = `${name}@example.test`;
    await rows(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${s.sellerId}, ${email}, 'authenticated', 'authenticated')`);
    await rows(sql`INSERT INTO users (id, email) VALUES (${s.sellerId}, ${email}) ON CONFLICT DO NOTHING`);
    await rows(sql`INSERT INTO sellers (id, business_name, display_name, slug, support_email, status) VALUES (${s.sellerId}, ${name}, ${name}, ${name}, ${email}, 'approved')`);
    const contact = JSON.stringify({ phone: "01012345678", address: { line: `${label} street`, city: "Cairo", country: "EG" }, social: [{ platform: "instagram", value: "https://www.instagram.com/roseshop", enabled: true, order: 0 }] });
    await rows(sql`INSERT INTO stores (id, seller_id, name, subdomain, status, site_status, default_locale, contact) VALUES (${s.storeId}, ${s.sellerId}, ${`${label} Shop`}, ${`${name}-b`}, 'active', 'published', 'en', ${contact}::jsonb)`);
    const price = JSON.stringify({ base: 100, list: 100, final: 80 });
    await rows(sql`INSERT INTO products (id, seller_id, store_id, category_id, status, quantity, price, images)
      VALUES (${s.productId}, ${s.sellerId}, ${s.storeId}, (SELECT id FROM categories LIMIT 1), 'active', 5, ${price}::jsonb, ${JSON.stringify([`${label}/lamp one.png`])}::jsonb)`);
    await rows(sql`INSERT INTO product_translations (product_id, locale, title, slug) VALUES (${s.productId}, 'en', ${`${label} Lamp`}, ${`${name}-lamp`})`);
    await rows(sql`INSERT INTO coupons (id, seller_id, store_id, code, name, discount_type, discount_value, starts_at, expires_at)
      VALUES (${s.couponId}, ${s.sellerId}, ${s.storeId}, ${`${label.toUpperCase()}10`}, ${label}, 'percentage', 10, now() - interval '1 day', now() + interval '5 days')`);
  };

  const design = (s: Shop) => ({
    version: 1,
    style: { headerColor: "#112233" },
    blocks: [
      { id: "h", type: "header" },
      { id: "t", type: "text", text: "<b>Hello</b> **there**" },
      { id: "i", type: "image", path: s.picture, alt: "Sale", link: { to: "product", productId: s.productId } },
      { id: "p", type: "products", productIds: [s.productId] },
      { id: "c", type: "coupon", couponId: s.couponId, text: "" },
      { id: "b", type: "button", label: "About us", link: { to: "path", path: "/pages/about" } },
      { id: "s", type: "social" },
    ],
  });
  const draft = (s: Shop) => ({ subject: "News", body: "", ctaLabel: null, productIds: [], design: design(s), locale: "en" as const });
  const preview = async (s: Shop) => {
    const { mail } = await load();
    const result = await mail.renderStoreCampaignPreview({ sellerId: own.sellerId, storeId: own.storeId, kind: "campaign", draft: draft(s) });
    if (!result.ok) throw new Error(result.error);
    return result.html;
  };

  beforeAll(async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "abc");
    await create(own, "Rose");
    await create(other, "Fox");
  }, 60_000);

  afterAll(async () => {
    vi.unstubAllEnvs();
    const { sql } = await load();
    for (const s of [own, other]) {
      await rows(sql`DELETE FROM email_deliveries WHERE metadata ->> 'storeId' = ${s.storeId}`);
      await rows(sql`DELETE FROM coupons WHERE id = ${s.couponId}`);
      await rows(sql`DELETE FROM products WHERE id = ${s.productId}`);
      await rows(sql`DELETE FROM auth.users WHERE id = ${s.sellerId}`);
    }
  }, 60_000);

  it("shows the store's own pages, price, picture, code and accounts, and nothing of Tallaby's", async () => {
    const html = await preview(own);
    expect(html).toContain("https://abc.supabase.co/storage/v1/object/public/products/Rose/lamp%20one.png");
    expect(html).toContain(`https://abc.supabase.co/storage/v1/object/public/store-media/${own.picture}`);
    for (const text of ["Rose Lamp", "80 EGP", "100 EGP", "ROSE10", "Rose street", "01012345678", "#112233", "/pages/about"]) expect(html).toContain(text);
    expect(html).toContain('href="https://www.instagram.com/roseshop"');
    expect(html).toContain("&lt;b&gt;Hello&lt;/b&gt;");
    expect(html).toContain("/api/email/unsubscribe?token=");
    expect(html).not.toMatch(/Follow Tallaby|Powered by|usetallaby/i);
  });

  it("leaves out another seller's product, picture and coupon", async () => {
    const html = await preview(other);
    expect(html).not.toMatch(/Fox|FOX10/);
    expect(html).not.toContain(other.picture);
    expect(html).toContain("About us");
  });

  it("saves only what is the store's, and refuses a coupon that will have ended", async () => {
    const { lib, campaigns, sql } = await load();
    const id = (await campaigns.createCampaignDraft(own.sellerId, own.storeId, own.sellerId, "newArrivals"))!;
    expect((await campaigns.getStoreCampaign(own.sellerId, own.storeId, id))!.productIds).toEqual([own.productId]);
    const save = async (s: Shop) => {
      const parsed = lib.parseCampaignInput({ ...draft(s), audience: "all" });
      if (!parsed.ok) throw new Error(parsed.error);
      expect(await campaigns.saveCampaignDraft(own.sellerId, own.storeId, id, parsed.value)).toBe(true);
      return (await campaigns.getStoreCampaign(own.sellerId, own.storeId, id))!;
    };
    const foreign = await save(other);
    expect(foreign.productIds).toEqual([]);
    expect(JSON.stringify(foreign.design)).not.toContain(other.productId);
    expect(JSON.stringify(foreign.design)).not.toContain(other.picture);

    const saved = await save(own);
    expect(saved.productIds).toEqual([own.productId]);
    expect(saved.body).toBe("<b>Hello</b> **there**");
    expect(lib.campaignSendError(saved)).toBeNull();
    const queue = (scheduledAt?: Date) => campaigns.queueCampaign(own.sellerId, own.storeId, id, { scheduledAt });
    expect(await queue(new Date(Date.now() + 10 * 86_400_000))).toEqual({ ok: false, error: "couponEnded" });
    // Nobody to send to: past every check, and nothing is queued.
    expect(await queue()).toEqual({ ok: false, error: "noRecipients" });
    expect(await campaigns.getStoreCampaign(other.sellerId, other.storeId, id)).toBeNull();
    await rows(sql`DELETE FROM store_email_campaigns WHERE id = ${id}::uuid`);
  });

  it("sends a queued campaign once, skips one whose coupon ended, and still sends an older one", async () => {
    const { mail, sql } = await load();
    const queued = async (content: object | null) => {
      const [campaign] = await rows(sql`INSERT INTO store_email_campaigns (store_id, seller_id, subject, body, product_ids, status, locale, design)
        VALUES (${own.storeId}, ${own.sellerId}, 'News', 'Old text', ARRAY[${own.productId}]::uuid[], 'sending', 'en', ${content ? JSON.stringify(content) : null}::jsonb) RETURNING id`);
      const [recipient] = await rows(sql`INSERT INTO store_email_campaign_recipients (campaign_id, store_id, email) VALUES (${campaign!.id}, ${own.storeId}, ${`${randomUUID()}@example.test`}) RETURNING id`);
      return String(recipient!.id);
    };
    const first = await queued(design(own));
    expect((await mail.sendStoreCampaign(first)).status).toBe("sent");
    await mail.sendStoreCampaign(first);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect((await mail.sendStoreCampaign(await queued(null))).status).toBe("sent");
    expect(sendEmail).toHaveBeenCalledTimes(2);

    await rows(sql`UPDATE coupons SET is_active = false WHERE id = ${own.couponId}`);
    expect(await mail.sendStoreCampaign(await queued(design(own)))).toEqual({ status: "skipped", reason: "coupon_ended" });
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });
});
