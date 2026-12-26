import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * The AI Store Builder against a real database (ROADMAP.md F-54), with the model
 * mocked: no live AI call is ever made here. Throwaway sellers; deleting their
 * auth rows removes all they own (0134). Runs only when TEST_DATABASE_URL is
 * set; never point it at production.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) {
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
}

const copy = (title: string) => ({
  title,
  description: "A hand-poured soy wax candle.",
  bulletPoints: ["Soy wax"],
  metaTitle: title,
  metaDescription: "A hand-poured soy wax candle.",
  metaKeywords: ["candle"],
  contentBlocks: [{ kind: "paragraph", text: "Hand poured.", items: [] }],
});

const autofill = {
  localized: { ar: copy("شمعة فانيليا"), en: copy("Vanilla candle") },
  categoryHint: "candles",
  brandName: null,
  storeCategoryName: "شموع",
  price: { list: 9999, final: null, discountPercent: null, discountEndsAt: null },
  quantity: 777,
  condition: "new",
  variantTypes: [],
  reviews: [],
  productPhotos: [],
  missing: [],
  warnings: [],
  dimensions: { length: null, width: null, height: null, unit: null, weight: null, weightUnit: null },
  sku: null,
  showLiveViews: null,
};

vi.mock("@workspace/ai", async (original) => ({
  ...(await original<typeof import("@workspace/ai")>()),
  // Slots are filled with their own text, so the test sees that writing leaves the tree valid.
  generateStructured: vi.fn(async (options: { feature: string; content: { text: string }[] }) => {
    if (options.feature === "store_builder_site_copy") {
      const slots = JSON.parse(/SLOTS \(JSON\):\n(.*)\n/.exec(options.content[0]!.text)![1] ?? "[]") as { id: string }[];
      return { object: { values: slots.map((slot) => ({ id: slot.id, ar: "نص جديد", en: "New text" })) }, usage: {}, modelId: "mock" };
    }
    if (options.feature === "store_builder_policies") return { object: { returnPolicy: "استبدال خلال 14 يوم." }, usage: {}, modelId: "mock" };
    if (options.feature === "store_builder_shipping") {
      return { object: { zones: [{ places: ["Cairo"], price: 50, daysMin: 1, daysMax: 2, freeOver: null }, { places: ["Narnia"], price: 60, daysMin: null, daysMax: null, freeOver: null }] }, usage: {}, modelId: "mock" };
    }
    if (options.feature === "store_builder_intake")
      return {
        object: {
          storeNameAr: null, storeNameEn: null, industryHint: "handmade candles", audience: null, tone: null, styleWords: ["warm"], taglineAr: null, taglineEn: null, photoKeywordsEn: [],
          phone: "01099999999", whatsapp: null, email: null, socialLinks: ["https://instagram.com/made-up"],
          pageName: "Noor", pageBio: null, pagePhone: "01555555555", pageProducts: [{ name: "Vanilla candle", price: 150 }],
        },
        usage: {},
        modelId: "mock",
      };
    if (options.feature === "store_builder_chat")
      return { object: { actions: [], reply: "هنبني متجر شموع يدوي.", question: "إيه اللي بيميز شموعك؟", options: ["طبيعية", "ريحتها قوية"] }, usage: {}, modelId: "mock" };
    return { object: { notes: [] }, usage: {}, modelId: "mock" };
  }),
}));
vi.mock("@workspace/cache", async (original) => ({ ...(await original<typeof import("@workspace/cache")>()), applyInvalidation: vi.fn(async () => {}) }));
vi.mock("@workspace/lib/orders", () => ({ sendStoreCreatedEmail: vi.fn(async () => {}) }));
vi.mock("next-intl/server", () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));
vi.mock("@/app/[locale]/(main)/stores/[storeId]/products/add/ai/ai-autofill.server", () => ({ autofillProduct: vi.fn(async () => ({ output: autofill, cached: false })) }));
vi.mock("@/actions/categories", async () => {
  const { db, categories } = await import("@workspace/db");
  return {
    getAllCategories: async () => ({ data: await db.select({ id: categories.id, name: categories.name, nameAr: categories.nameAr, slug: categories.slug, level: categories.level }).from(categories) }),
  };
});

describe.skipIf(!TEST_DATABASE_URL)("AI Store Builder (integration)", { timeout: 300_000 }, () => {
  const sellerId = randomUUID();
  const otherSellerId = randomUUID();
  const ctx = { sellerId, userId: sellerId, sellerStatus: "approved" };

  const load = async () => ({
    ...(await import("@workspace/db")),
    ...(await import("./builder.store.server")),
    ...(await import("./builder-run.server")),
    ...(await import("./builder.dto")),
    ...(await import("./builder.lib")),
  });

  const makeSeller = async (id: string) => {
    const { db, sql } = await load();
    const email = `qa-${id.slice(0, 8)}@example.test`;
    await db.execute(sql`INSERT INTO auth.users (id, email, aud, role) VALUES (${id}, ${email}, 'authenticated', 'authenticated') ON CONFLICT DO NOTHING`);
    await db.execute(sql`INSERT INTO users (id, email, is_guest) VALUES (${id}, ${email}, false) ON CONFLICT DO NOTHING`);
    await db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, support_email, status)
      SELECT ${id}, 'QA builder', 'QA builder', ${`qa-${id.slice(0, 8)}`}, ${email}, 'approved'`);
  };

  beforeAll(async () => {
    await makeSeller(sellerId);
    await makeSeller(otherSellerId);
    // The test database has only a few categories (docs/ops/test-database.md): the one these products need.
    const { db, sql } = await load();
    await db.execute(sql`INSERT INTO categories (name, name_ar, slug, level) SELECT 'Candles', 'شموع', 'qa-candles', 1 WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = 'qa-candles')`);
  }, 120_000);

  afterAll(async () => {
    const { db, sql } = await load();
    await db.execute(sql`DELETE FROM auth.users WHERE id = ANY(${`{${sellerId},${otherSellerId}}`}::uuid[])`);
  }, 120_000);

  // F-158a: signup makes a Free seller's one store, so a dashboard build must fill it (a second is refused).
  it("a dashboard build fills the seller's own new store, and never a published one", async () => {
    const { db, sql, eq, and, stores, startBuild, ensureStore } = await load();
    const { buildTarget, startDashboardBuild } = await import("./builder-chat-v2.server");
    const id = randomUUID();
    await makeSeller(id);
    try {
      // The store a new seller gets from the database when the account is made.
      const [first] = await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, id));
      await db.update(stores).set({ name: "عود" }).where(and(eq(stores.id, first!.id), eq(stores.sellerId, id)));
      const own = { sellerId: id, userId: id, sellerStatus: "approved" };

      // How it was: no store named, so the build makes a second one and the plan refuses it.
      const before = await startBuild(id, (state) => ({ ...state, name: "عود" }));
      if (!before.ok) throw new Error(before.error);
      await expect(ensureStore(own, before.build)).rejects.toMatchObject({ reason: "store_limit" });
      await db.execute(sql`DELETE FROM store_builds WHERE seller_id = ${id}`);

      const target = await buildTarget(id, 1, null);
      expect(target).toEqual({ ok: true, storeId: first!.id });
      const started = await startDashboardBuild(id, first!.id);
      if (!started.ok) throw new Error(started.error);
      expect(started.build).toMatchObject({ targetStoreId: first!.id, state: { flow: "v2", storeName: "عود" } });
      await expect(ensureStore(own, started.build)).resolves.toBe(first!.id);
      expect(await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, id))).toHaveLength(1);

      // Another seller can't aim a build at it, and once published nobody can.
      await expect(buildTarget(otherSellerId, 1, first!.id)).resolves.toEqual({ ok: false, error: "badInput" });
      await db.update(stores).set({ siteStatus: "published", firstPublishedAt: new Date().toISOString() }).where(and(eq(stores.id, first!.id), eq(stores.sellerId, id)));
      await expect(buildTarget(id, 1, first!.id)).resolves.toEqual({ ok: false, error: "storePublished" });
      await expect(buildTarget(id, 1, null)).resolves.toEqual({ ok: false, error: "storeLimit" });
      await expect(ensureStore(own, { ...started.build, storeId: null })).rejects.toMatchObject({ reason: "store_published" });
    } finally {
      await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    }
  });

  // F-158b–c: the home sends everything once; what AI read from pictures waits for the seller.
  it("starts from the home input with one reading call and the agent's opening line, and stores no screenshot", async () => {
    const { db, sql, eq, stores, storeBuilds, loadOpenBuild } = await load();
    const { startBuildFromHome } = await import("./builder-chat-v2.server");
    const { generateStructured } = await import("@workspace/ai");
    const id = randomUUID();
    await makeSeller(id);
    try {
      const [store] = await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, id));
      const calls = vi.mocked(generateStructured).mock.calls.length;
      const input = { storeType: "store" as const, text: "شموع يدوي", links: "instagram.com/noor", pageText: "شمعة الورد رجعت", color: "#b45309", logo: null, logoColors: [], shots: [{ data: new Uint8Array([1, 2, 3]), mediaType: "image/jpeg" as const }], shippingPrice: null, fileFollows: false };
      const started = await startBuildFromHome(id, store!.id, input);
      if (!started.ok) throw new Error(started.error);
      expect(started.notice).toBeNull();
      expect(vi.mocked(generateStructured).mock.calls.length - calls).toBe(2);

      // The posts are read by the intake call only, and not kept.
      const intake = vi.mocked(generateStructured).mock.calls[calls]![0] as unknown as { content: { text: string }[] };
      expect(intake.content[0]!.text).toContain("شمعة الورد رجعت");
      const saved = await loadOpenBuild(id);
      expect(JSON.stringify(saved!.state)).not.toContain("شمعة الورد رجعت");
      expect(saved).toMatchObject({ targetStoreId: store!.id, status: "collecting" });
      expect(saved!.state).toMatchObject({
        about: "شموع يدوي",
        primaryColor: "#b45309",
        intakeDone: true,
        social: [{ platform: "instagram", value: expect.stringContaining("noor") }],
        // Never from a picture or made up: only offered.
        contact: { phone: null, whatsapp: null, email: null },
        pageWhatsapp: expect.stringContaining("1555555555"),
        fileRows: [{ name: "Vanilla candle", price: 15_000, stock: null, check: true }],
      });
      expect(JSON.stringify(saved!.state)).not.toContain("made-up");
      // The agent talks first; its question can be answered with a tap.
      expect(saved!.state.messages).toContainEqual({ role: "assistant", text: "هنبني متجر شموع يدوي. إيه اللي بيميز شموعك؟", options: ["طبيعية", "ريحتها قوية"] });
      expect(saved!.chatTurns).toBe(1);

      // Sending it again starts over instead of mixing two descriptions.
      const again = await startBuildFromHome(id, store!.id, { ...input, text: "عطور", shots: [] });
      expect(again.ok && again.build.id).not.toBe(saved!.id);
      const rows = await db.select({ status: storeBuilds.status }).from(storeBuilds).where(eq(storeBuilds.sellerId, id));
      expect(rows.map((row) => row.status).sort()).toEqual(["abandoned", "collecting"]);
    } finally {
      await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    }
  });

  // F-158g: the form gives the delivery price, the colour comes from the logo, and the design is picked, not asked.
  it("picks the design itself, picks again once the products of the links arrive, and lets the seller change it", async () => {
    const { db, sql, eq, and, stores, loadOpenBuild } = await load();
    const { attachFile, changeDesign, editText, startBuildFromHome } = await import("./builder-chat-v2.server");
    const { generateStructured } = await import("@workspace/ai");
    const id = randomUUID();
    await makeSeller(id);
    try {
      const [store] = await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, id));
      await db.update(stores).set({ name: "نور" }).where(and(eq(stores.id, store!.id), eq(stores.sellerId, id)));
      const started = await startBuildFromHome(id, store!.id, { storeType: "store", text: "شموع يدوي", links: "", pageText: "", color: "#b45309", logo: null, logoColors: ["#b45309"], shots: [], shippingPrice: 60, fileFollows: true });
      if (!started.ok) throw new Error(started.error);
      expect(started.build.state).toMatchObject({ name: "نور", primaryColor: "#b45309", shipping: { mode: "template", template: "egypt_flat", price: 60 }, autoDesign: true, intakeFilePending: true });
      expect(started.build.state.industryId).not.toBeNull();
      expect(started.build.state.templateKey).toBe(started.build.state.shortlist[0]);
      expect(started.build.state.templateKey).toBeTruthy();

      const ctx2 = { sellerId: id, emailConfirmed: true, ip: null };
      const rows = [{ row: 2, cells: ["شمعة فانيليا", "Vanilla candle", "", "", "150", "https://shop.test/1.jpg"] }];
      const attached = await attachFile(ctx2, started.build, { headers: ["name ar", "name en", "description ar", "description en", "price", "images"], rows, source: "links" });
      expect(attached.error).toBeUndefined();
      const withProducts = (await loadOpenBuild(id))!;
      expect(withProducts.state).toMatchObject({ intakeFilePending: false, fileRows: [{ name: "شمعة فانيليا", price: 15_000, stock: null }] });
      expect(withProducts.state.templateKey).toBe(withProducts.state.shortlist[0]);
      expect(withProducts.state.messages).toContainEqual(expect.objectContaining({ key: "v2.activity.readLinks" }));

      await changeDesign(ctx2, withProducts);
      const changed = (await loadOpenBuild(id))!;
      expect(changed.state).toMatchObject({ templateKey: null, autoDesign: false, pendingQuestions: { round: "design" }, shortlist: withProducts.state.shortlist });

      // A number the seller never said is refused; the agent gets one more call and only then answers (F-158i).
      const model = vi.mocked(generateStructured);
      const turn = (amount: number, reply: string) => ({ object: { actions: [{ do: "set_delivery", target: null, text: null, amount, stock: null }], reply, question: null, options: [] }, usage: {}, modelId: "mock" }) as never;
      model.mockResolvedValueOnce(turn(99, "خليته 99.")).mockResolvedValueOnce(turn(70, "التوصيل بقى 70 جنيه."));
      await editText(ctx2, changed, "خلي التوصيل 70");
      const talked = (await loadOpenBuild(id))!;
      expect(talked.state.shipping).toMatchObject({ price: 70 });
      expect(talked.state.messages.at(-1)).toEqual({ role: "assistant", text: "التوصيل بقى 70 جنيه." });
      expect(JSON.stringify(talked.state.messages)).not.toContain("99");
      expect(talked.chatTurns).toBe(changed.chatTurns + 2);
      expect((model.mock.calls.at(-1)![0] as unknown as { content: { text: string }[] }).content[0]!.text).toContain("refused");
    } finally {
      await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    }
  });

  it("gives one open conversation, and one free build per account and per phone", async () => {
    const { startBuild, claimFreeBuild, withNextQuestion, loadBuild, abandonBuild } = await load();
    const first = await startBuild(sellerId, withNextQuestion);
    if (!first.ok) throw new Error(first.error);
    const again = await startBuild(sellerId, withNextQuestion);
    expect(again.ok && again.build.id).toBe(first.build.id);

    const phone = `010${sellerId.replace(/\D/g, "").slice(0, 8).padEnd(8, "0")}`;
    const claims = await Promise.all([
      claimFreeBuild({ sellerId, buildId: first.build.id, phone, ip: `qa-${sellerId}` }),
      claimFreeBuild({ sellerId, buildId: first.build.id, phone, ip: `qa-${sellerId}` }),
    ]);
    expect(claims.sort()).toEqual(["already", "claimed"]);
    expect((await loadBuild(sellerId, first.build.id))?.free).toBe(true);

    // Another account with the same phone.
    const other = await startBuild(otherSellerId, withNextQuestion);
    if (!other.ok) throw new Error(other.error);
    await expect(claimFreeBuild({ sellerId: otherSellerId, buildId: other.build.id, phone, ip: null })).resolves.toBe("phoneUsed");
    // Another seller can't read this build.
    await expect(loadBuild(otherSellerId, first.build.id)).resolves.toBeNull();

    // Restarting before a build began keeps the free build.
    await abandonBuild(sellerId, first.build.id);
    const restarted = await startBuild(sellerId, withNextQuestion);
    if (!restarted.ok) throw new Error(restarted.error);
    expect(restarted.build.id).not.toBe(first.build.id);
    expect(restarted.build.free).toBe(true);
    expect(restarted.build.state.paid).toBe(false);
  });

  it("limits the free builds of one address", async () => {
    const { claimFreeBuild, BUILDER_LIMITS, db, storeBuildClaims } = await load();
    const ip = `qa-ip-${randomUUID()}`;
    const { hashIp } = await load();
    const ipHash = hashIp(ip);
    const ids = Array.from({ length: BUILDER_LIMITS.freeBuildsPerIpPerDay }, () => randomUUID());
    for (const id of ids) await makeSeller(id);
    await db.insert(storeBuildClaims).values(ids.map((id) => ({ sellerId: id, ipHash })));
    await expect(claimFreeBuild({ sellerId: otherSellerId, buildId: randomUUID(), phone: null, ip })).resolves.toBe("ipLimit");
    const { sql } = await load();
    await db.execute(sql`DELETE FROM auth.users WHERE id = ANY(${`{${ids.join(",")}}`}::uuid[])`);
  });

  it("builds a whole store once, as drafts, and never publishes", async () => {
    const { startBuild, withNextQuestion, runBuildStep, loadBuild, saveBuild, parseBuilderState, loadReview, db, products, stores, storePages, sellers, storeShippingZones, eq, aiUsageLogs, buildSpendMicroUsd } = await load();
    const started = await startBuild(sellerId, withNextQuestion);
    if (!started.ok) throw new Error(started.error);

    // A store for the seller to be built into, and a real template key.
    const { CODE_TEMPLATES } = await import("@workspace/store-sections/templates");
    const state = {
      ...parseBuilderState({}),
      name: "نور للشموع",
      about: "شموع يدوي",
      industryId: "handmade",
      contact: { phone: "01012345678", whatsapp: null, email: "qa@example.test" },
      social: [{ platform: "instagram", value: "https://instagram.com/noor" }],
      socialDone: true,
      brief: { nameEn: `qa builder ${sellerId.slice(0, 6)}`, taglineAr: "شموع", taglineEn: "Candles", audience: "الكل", tone: "دافي", styleWords: ["warm"] },
      briefConfirmed: true,
      logoDone: true,
      shortlist: [CODE_TEMPLATES[0]!.key],
      templateKey: CODE_TEMPLATES[0]!.key,
      products: [
        { id: "a1", name: "Vanilla", details: "", price: 150, compareAtPrice: null, stock: 20, unlimited: false, photos: [] },
        { id: "b2", name: "Lavender", details: "", price: 170, compareAtPrice: 200, stock: null, unlimited: true, photos: [] },
      ],
      productsDone: true,
      shipping: { mode: "text" as const, text: "Cairo 50, Narnia 60" },
      returns: { kind: "days" as const, days: 14 },
    };
    // Bound to the store the seller got at signup, as every dashboard build is (F-158a).
    const [own] = await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, sellerId));
    await saveBuild(sellerId, started.build.id, { state, status: "building", targetStoreId: own!.id });

    for (let i = 0; i < 30; i++) {
      const build = await loadBuild(sellerId, started.build.id);
      if (!build) throw new Error("no build");
      const step = await runBuildStep(ctx, build);
      if (step.finished) break;
    }
    const done = await loadBuild(sellerId, started.build.id);
    expect(done?.status).toBe("review");
    expect(done?.storeId).toBeTruthy();

    const made = await db.select().from(products).where(eq(products.sellerId, sellerId));
    expect(made).toHaveLength(2);
    // Hidden, with the seller's figures and never the model's.
    expect(made.every((product) => product.status === "draft")).toBe(true);
    expect(made.map((product) => (product.price as { list?: number; final?: number }).final ?? (product.price as { list?: number }).list).sort()).toEqual(expect.arrayContaining([150]));
    expect(JSON.stringify(made.map((product) => product.price))).not.toContain("9999");
    expect(made.find((product) => product.sku?.endsWith("-B2"))?.trackStock).toBe(false);

    const [store] = await db.select().from(stores).where(eq(stores.id, done!.storeId!));
    expect(store).toMatchObject({ sellerId, name: "نور للشموع", siteStatus: "draft", publishedRevisionId: null, templateKey: CODE_TEMPLATES[0]!.key });
    const pages = await db.select().from(storePages).where(eq(storePages.storeId, store!.id));
    expect(JSON.stringify(pages.map((page) => page.draftContent))).toContain("نص جديد");

    const zones = await db.select().from(storeShippingZones).where(eq(storeShippingZones.storeId, store!.id));
    expect(zones).toHaveLength(1);
    const [seller] = await db.select({ returnPolicy: sellers.returnPolicy }).from(sellers).where(eq(sellers.id, sellerId));
    expect(seller?.returnPolicy).toContain("14");

    // The review reads what is really there.
    const review = await loadReview(ctx, done!);
    expect(review.products).toHaveLength(2);
    expect(review.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining(["productsWithoutPhoto", "placesNotRecognised", "noLogo"]));
    expect(review.issues.map((issue) => issue.code)).not.toContain("pagesInvalid");
    expect(review.regenerationsLeft).toBe(2);
    expect((await db.select().from(products).where(eq(products.sellerId, sellerId))).length).toBe(2);

    // Spend comes from the usage rows.
    await db.insert(aiUsageLogs).values({ sellerId, feature: "store_builder_product", model: "mock", status: "ok", costMicroUsd: 1234 });
    await expect(buildSpendMicroUsd(sellerId, done!)).resolves.toBeGreaterThanOrEqual(1234);
    await db.insert(aiUsageLogs).values({ sellerId, feature: "product_autofill", model: "mock", status: "ok", costMicroUsd: 1_000_000 });
    await expect(buildSpendMicroUsd(sellerId, done!)).resolves.toBeLessThan(1_000_000);
  });

  // F-158h: the trade's theme, with a home that sells the one product.
  it("builds a landing page for one product and publishes it with that product in it", async () => {
    const { db, sql, eq, and, stores, storePages, products, loadBuild, saveBuild, runBuildStep } = await load();
    const { startBuildFromHome } = await import("./builder-chat-v2.server");
    const id = randomUUID();
    await makeSeller(id);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), { headers: { "content-type": "image/jpeg" } })));
    try {
      const [store] = await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, id));
      await db.update(stores).set({ name: "نور" }).where(and(eq(stores.id, store!.id), eq(stores.sellerId, id)));
      const started = await startBuildFromHome(id, store!.id, { storeType: "landing", text: "شمعة فانيليا", links: "", pageText: "", color: null, logo: null, logoColors: [], shots: [], shippingPrice: 60, fileFollows: false });
      if (!started.ok) throw new Error(started.error);
      const { state } = started.build;
      expect(state).toMatchObject({ storeType: "landing", pendingQuestions: { round: "products" } });
      expect(state.pendingQuestions!.questions[0]!.options.map((option) => option.value)).toEqual(["photos", "type", "none"]);
      expect(state.templateKey).toBeTruthy();

      const product = { id: "a1", name: "Vanilla", details: "", price: 150, compareAtPrice: null, stock: 20, unlimited: false, photos: [`ai-builder/${id}/${started.build.id}/a.jpg`] };
      await saveBuild(id, started.build.id, { state: { ...state, products: [product], productsChoice: "photos", productsDone: true, returns: { kind: "days", days: 14 } }, status: "building" });
      const own = { sellerId: id, userId: id, sellerStatus: "approved" };
      for (let i = 0; i < 30; i++) if ((await runBuildStep(own, (await loadBuild(id, started.build.id))!)).finished) break;

      const [made] = await db.select({ id: products.id, status: products.status }).from(products).where(eq(products.sellerId, id));
      expect(made?.status).toBe("active");
      const [live] = await db.select({ siteStatus: stores.siteStatus, templateKey: stores.templateKey }).from(stores).where(eq(stores.id, store!.id));
      expect(live).toEqual({ siteStatus: "published", templateKey: state.templateKey });
      const pages = await db.select().from(storePages).where(eq(storePages.storeId, store!.id));
      const home = pages.find((page) => page.isHome)!.draftContent as { sections: { id: string }[] };
      expect(home.sections.map((section) => section.id)).toEqual(["landing-hero", "landing-benefits", "landing-buy", "landing-steps", "landing-faq", "landing-closing"]);
      expect(home.sections.filter((section) => JSON.stringify(section).includes(made!.id)).map((section) => section.id)).toEqual(["landing-hero", "landing-buy"]);
      expect(JSON.stringify(home)).toContain("نص جديد");
      // The theme's other pages stay.
      expect(pages.length).toBeGreaterThan(1);
    } finally {
      vi.unstubAllGlobals();
      await db.execute(sql`DELETE FROM auth.users WHERE id = ${id}`);
    }
  });
});
