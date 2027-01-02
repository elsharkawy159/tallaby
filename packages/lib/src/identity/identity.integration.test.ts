import { randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthUsers, createPartners } from "../../../db/src/testing/auth-users";
import type { IdentitySource, IdType } from "./identity.lib";

/**
 * ID checks with photos for Partners, Tallaby Pay and Talent (F-217), against a
 * Postgres with 0268 applied. Skipped when TEST_DATABASE_URL is unset. Storage
 * is a map; the sweep reads `storage.objects` of the test database.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const stored = vi.hoisted(() => new Map<string, Uint8Array>());
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({
    storage: {
      from: (bucket: string) => ({
        createSignedUploadUrl: async (path: string) => ({ data: { path, token: `${bucket}:token` }, error: null }),
        createSignedUrl: async (path: string, seconds: number) =>
          stored.has(path) ? { data: { signedUrl: `https://files.test/${path}?for=${seconds}` }, error: null } : { data: null, error: new Error("missing") },
        remove: async (paths: string[]) => (paths.forEach((path) => stored.delete(path)), { error: null }),
      }),
    },
  }),
}));

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const REASON = "The photo is blurry";

describe.skipIf(!TEST_DATABASE_URL)("identity checks (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 6);
  const people: string[] = [];
  let d: typeof import("@workspace/db");
  let lib: typeof import("./server");
  let pay: typeof import("../tallaby-pay/payouts.server");
  let talent: typeof import("../freelancers/bell.server");
  let admin: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    lib = await import("./server");
    pay = await import("../tallaby-pay/payouts.server");
    talent = await import("../freelancers/bell.server");
    admin = await makeAdmin();
  }, 120_000);
  beforeEach(() => {
    vi.stubGlobal("fetch", async (url: string) => {
      const bytes = stored.get(new URL(url).pathname.slice(1))!;
      return new Response(bytes.slice(0, 16), { status: 206, headers: { "content-range": `bytes 0-15/${bytes.length}` } });
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    await d.db.execute(sql`DELETE FROM admin_notifications WHERE data->>'partnerId' IN ${people} OR data->>'freelancerId' IN ${people} OR seller_id IN ${people}`);
    await d.db.delete(d.users).where(inArray(d.users.id, people));
  }, 120_000);

  async function makePerson() {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false });
    people.push(id);
    return id;
  }
  async function makeAdmin() {
    const id = await makePerson();
    await d.db.update(d.users).set({ role: "admin", isVerified: true }).where(eq(d.users.id, id));
    return id;
  }
  async function makePartner(id?: string) {
    const person = id ?? (await makePerson());
    await createPartners(person);
    return person;
  }
  async function makeSeller(id?: string) {
    const person = id ?? (await makePerson());
    const name = `idc-${tag}-${people.indexOf(person)}`;
    await d.db.execute(sql`
      INSERT INTO sellers (id, business_name, display_name, slug, subdomain, support_email, status)
      VALUES (${person}, ${name}, ${name}, ${name}, ${name}, ${`${name}@example.com`}, 'approved')`);
    return person;
  }
  async function makeFreelancer(id?: string) {
    const person = id ?? (await makePerson());
    await d.db.insert(d.freelancers).values({ userId: person, username: `idc-${tag}-${people.indexOf(person)}`, displayName: "Nour" });
    return person;
  }

  /** Signs, uploads, and gives the form that names the photos. */
  async function uploaded(userId: string, idType: IdType = "national_id", legalName = "Omar Ali") {
    const photo = { type: "image/png" as const, size: PNG.length };
    const signed = await lib.signIdentityUploads(userId, { idType, photos: { front: photo, ...(idType === "national_id" && { back: photo }) } });
    if (!signed.success) throw new Error(signed.error);
    for (const { path } of signed.uploads) stored.set(path, PNG);
    return { checkId: signed.checkId, legalName, idType, photos: { front: "image/png", ...(idType === "national_id" && { back: "image/png" }) } };
  }
  const send = async (userId: string, source: IdentitySource, idType?: IdType, legalName?: string) => lib.submitIdentityCheck(userId, source, await uploaded(userId, idType, legalName));
  const checks = (userId: string) => d.db.select().from(d.identityChecks).where(eq(d.identityChecks.userId, userId)).orderBy(desc(d.identityChecks.submittedAt));
  const waiting = async (userId: string) => (await lib.listIdentityChecks("submitted")).find((row) => row.userId === userId)!;
  const newNumber = () => `2980101${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
  const verify = async (userId: string, idNumber = newNumber(), more = {}) => {
    const { id, submittedAt } = await waiting(userId);
    return lib.verifyIdentityCheck(admin, { checkId: id, submittedAt, idNumber, ...more });
  };
  const reject = async (userId: string) => {
    const { id, submittedAt } = await waiting(userId);
    return lib.rejectIdentityCheck(admin, { checkId: id, submittedAt, status: "submitted", reason: REASON });
  };
  const state = async (userId: string, scope: "personal" | "any" = "personal") => (await lib.getIdentityChecks(d.db, userId, scope)).state;
  const audit = (userId: string) =>
    d.db.select().from(d.adminAuditLog).where(sql`${d.adminAuditLog.targetId} = ${userId} OR ${d.adminAuditLog.sellerId} = ${userId}`).orderBy(d.adminAuditLog.createdAt);

  describe("sending", () => {
    it("signs only the sides needed, in the person's own folder", async () => {
      const id = await makePartner();
      const photo = { type: "image/jpeg", size: 100 };
      const signed = await lib.signIdentityUploads(id, { idType: "passport", photos: { front: photo, back: photo } });
      if (!signed.success) throw new Error("not signed");
      expect(signed.uploads).toEqual([{ side: "front", path: `${id}/${signed.checkId}/front.jpg`, token: "identity-documents:token" }]);
      for (const input of [null, { idType: "national_id", photos: { front: photo } }, { idType: "passport", photos: { front: { type: "image/svg+xml", size: 9 } } }]) {
        expect(await lib.signIdentityUploads(id, input)).toEqual({ success: false, error: "invalid_input" });
      }
    });

    it("saves where the photos are, and no number", async () => {
      const id = await makePartner();
      const form = await uploaded(id);
      expect(await lib.submitIdentityCheck(id, "partners", form)).toEqual({ success: true });
      expect(await checks(id)).toMatchObject([
        { id: form.checkId, source: "partners", status: "submitted", idNumber: null, legacy: null, frontPath: `${id}/${form.checkId}/front.png`, backPath: `${id}/${form.checkId}/back.png` },
      ]);
      // The same form twice, and another one while it waits.
      expect(await lib.submitIdentityCheck(id, "partners", form)).toEqual({ success: false, error: "pending" });
      expect(await send(id, "partners")).toEqual({ success: false, error: "pending" });
      expect(stored.has(`${id}/${form.checkId}/front.png`)).toBe(true);
    });

    it("never takes another person's photos", async () => {
      const [owner, thief] = [await makePartner(), await makePartner()];
      const form = await uploaded(owner);
      expect(await lib.submitIdentityCheck(thief, "partners", form)).toEqual({ success: false, error: "photo_missing" });
      expect(await checks(thief)).toEqual([]);
    });

    it("refuses what isn't a photo and deletes it", async () => {
      const id = await makePartner();
      const form = await uploaded(id);
      const back = `${id}/${form.checkId}/back.png`;
      stored.set(back, new TextEncoder().encode("<html><script>alert(1)</script>"));
      expect(await lib.submitIdentityCheck(id, "partners", form)).toEqual({ success: false, error: "photo_invalid" });
      expect(stored.has(back)).toBe(false);
      expect(await checks(id)).toEqual([]);
    });

    it("is only for an open account of that product", async () => {
      const id = await makePerson();
      for (const source of ["partners", "tallaby_pay", "talent"] as const) expect(await send(id, source)).toEqual({ success: false, error: "not_allowed" });
      const partner = await makePartner();
      await d.db.update(d.partners).set({ status: "suspended" }).where(eq(d.partners.id, partner));
      expect(await send(partner, "partners")).toEqual({ success: false, error: "not_allowed" });
      const gone = await makeFreelancer();
      await d.db.update(d.freelancers).set({ deletedAt: new Date().toISOString() }).where(eq(d.freelancers.userId, gone));
      expect(await send(gone, "talent")).toEqual({ success: false, error: "not_allowed" });
      expect(await send(await makePartner(), "partners", "commercial_register")).toEqual({ success: false, error: "invalid_input" });
    });

    it("several sent at once, also from two products, leave one waiting", async () => {
      const id = await makeFreelancer(await makePartner());
      const forms = await Promise.all([uploaded(id), uploaded(id), uploaded(id)]);
      const results = await Promise.all(forms.map((form, i) => lib.submitIdentityCheck(id, i === 2 ? "talent" : "partners", form)));
      expect(results.filter((result) => result.success)).toHaveLength(1);
      expect(results.filter((result) => !result.success && result.error === "pending")).toHaveLength(2);
      expect(await checks(id)).toHaveLength(1);
    });

    it("an error never carries the name", async () => {
      const logs = vi.spyOn(console, "error").mockImplementation(() => {});
      const id = await makePartner();
      const form = await uploaded(id);
      await d.db.execute(sql.raw(`
        CREATE FUNCTION qa_refuse_id() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'qa: refused %', to_jsonb(new); END $$;
        CREATE TRIGGER qa_refuse_id BEFORE INSERT ON identity_checks FOR EACH ROW WHEN (new.user_id = '${id}') EXECUTE FUNCTION qa_refuse_id();`));
      try {
        const error = await lib.submitIdentityCheck(id, "partners", form).then(() => null, (e: Error) => e);
        expect(error).toBeInstanceOf(Error);
        expect(inspect([error, logs.mock.calls], { depth: 9, showHidden: true })).not.toContain("Omar");
      } finally {
        await d.db.execute(sql.raw("DROP TRIGGER qa_refuse_id ON identity_checks; DROP FUNCTION qa_refuse_id();"));
      }
    });

    it("rings the Admin bell for each one sent, without the name", async () => {
      const id = await makeFreelancer(await makePartner(await makeSeller()));
      await send(id, "partners");
      await reject(id);
      await send(id, "tallaby_pay");
      await reject(id);
      await send(id, "talent");
      const bells = await d.db
        .select()
        .from(d.adminNotifications)
        .where(sql`${d.adminNotifications.dedupeKey} LIKE ANY (SELECT '%:' || id::text FROM identity_checks WHERE user_id = ${id})`);
      expect(bells.map((bell) => bell.type).sort()).toEqual(["partner_identity_submitted", "talent_identity_submitted", "tallaby_pay_kyc_submitted"]);
      expect(JSON.stringify(bells)).not.toContain("Omar");
    });
  });

  describe("one check for every product", () => {
    it("an approved ID from Talent counts in Partners and Tallaby Pay, until it is taken back", async () => {
      const id = await makeFreelancer(await makePartner(await makeSeller()));
      await send(id, "talent");
      expect(await verify(id)).toMatchObject({ success: true, data: { source: "talent" } });
      expect([await state(id), await state(id, "any")]).toEqual(["verified", "verified"]);
      for (const source of ["partners", "tallaby_pay", "talent"] as const) expect(await send(id, source)).toEqual({ success: false, error: "verified" });

      const row = (await lib.listIdentityChecks("reviewed")).find(({ userId }) => userId === id)!;
      expect(await lib.rejectIdentityCheck(admin, { checkId: row.id, submittedAt: row.submittedAt, status: "verified", reason: REASON })).toMatchObject({ success: true });
      expect(await lib.getIdentityChecks(d.db, id, "any")).toMatchObject({ state: "rejected", reason: REASON, verifiedNames: [] });
      expect(await send(id, "partners")).toEqual({ success: true });
    });

    it("a commercial register counts in Tallaby Pay only, beside a personal ID", async () => {
      const id = await makePartner(await makeSeller());
      await send(id, "tallaby_pay", "commercial_register", "Acme LLC");
      expect([await state(id), await state(id, "any")]).toEqual(["missing", "submitted"]);
      // A person's own ID waits beside it.
      expect(await send(id, "partners")).toEqual({ success: true });
      expect(await checks(id)).toHaveLength(2);
      for (const row of (await lib.listIdentityChecks("submitted")).filter(({ userId }) => userId === id)) {
        const idNumber = row.idType === "national_id" ? newNumber() : "12345 / Cairo";
        expect(await lib.verifyIdentityCheck(admin, { checkId: row.id, submittedAt: row.submittedAt, idNumber })).toMatchObject({ success: true });
      }
      expect((await lib.getIdentityChecks(d.db, id, "personal")).verifiedNames).toEqual(["Omar Ali"]);
      expect((await lib.getIdentityChecks(d.db, id, "any")).verifiedNames.sort()).toEqual(["Acme LLC", "Omar Ali"]);
    });

    it("a seller's withdrawal page follows it", async () => {
      const id = await makeSeller();
      const [store] = await d.db.select({ id: d.stores.id }).from(d.stores).where(eq(d.stores.sellerId, id));
      const kyc = async () => (await pay.getTallabyPayWalletSummary(id, store!.id))!.kyc;
      expect(await kyc()).toEqual({ status: null, legalName: null, idType: null, rejectionReason: null });
      await send(id, "tallaby_pay", "passport");
      expect(await kyc()).toMatchObject({ status: "submitted", idType: "passport" });
      await reject(id);
      expect(await kyc()).toMatchObject({ status: "rejected", rejectionReason: REASON });
      await send(id, "tallaby_pay");
      await verify(id);
      expect(await kyc()).toMatchObject({ status: "verified", legalName: "Omar Ali", rejectionReason: null });
    });
  });

  describe("deciding", () => {
    it("is only for an admin, and never on their own account", async () => {
      const self = await makePartner(await makeAdmin());
      await send(self, "partners");
      const { id: checkId, submittedAt } = await waiting(self);
      const writes = [
        (actor: string) => lib.openIdentityPhotos(actor, { checkId }),
        (actor: string) => lib.verifyIdentityCheck(actor, { checkId, submittedAt, idNumber: newNumber() }),
        (actor: string) => lib.rejectIdentityCheck(actor, { checkId, submittedAt, status: "submitted", reason: REASON }),
      ];
      for (const write of writes) for (const actor of [await makePartner(), "nobody"]) expect(await write(actor)).toEqual({ success: false, error: "not_admin" });
      for (const write of writes.slice(1)) expect(await write(self)).toEqual({ success: false, error: "own_account" });
      expect(await checks(self)).toMatchObject([{ status: "submitted" }]);
      expect(await audit(self)).toEqual([]);
    });

    it("opens the photos for a minute and writes it down first", async () => {
      const id = await makePartner();
      await send(id, "partners");
      const { id: checkId } = await waiting(id);
      expect(await lib.openIdentityPhotos(admin, { checkId })).toEqual({
        success: true,
        data: { front: `https://files.test/${id}/${checkId}/front.png?for=60`, back: `https://files.test/${id}/${checkId}/back.png?for=60` },
      });
      const log = await audit(id);
      expect(log).toMatchObject([{ action: "identity_photos_opened", actorId: admin, targetType: "partner" }]);
      expect(JSON.stringify(log)).not.toMatch(/Omar|files\.test|front/);
      expect(await lib.openIdentityPhotos(admin, { checkId: randomUUID() })).toEqual({ success: false, error: "not_found" });
    });

    it("approves with the number typed from the photo, tells the person and logs neither name nor number", async () => {
      const id = await makePartner();
      await send(id, "partners");
      for (const wrong of [undefined, "", "123"]) expect(await verify(id, wrong as string, { idNumber: wrong })).toEqual({ success: false, error: "invalid_number" });
      const idNumber = newNumber();
      expect(await verify(id, ` ${idNumber} `)).toMatchObject({ success: true });
      expect(await checks(id)).toMatchObject([{ status: "verified", idNumber, reviewedBy: admin, rejectionReason: null }]);
      const bells = await d.db.select().from(d.partnerNotifications).where(eq(d.partnerNotifications.partnerId, id));
      expect(bells).toMatchObject([{ type: "identity_verified" }]);
      const log = await audit(id);
      expect(log).toMatchObject([{ action: "identity_check_verified", sellerId: null, targetType: "partner" }]);
      expect(JSON.stringify([log, bells])).not.toMatch(new RegExp(`Omar|${idNumber}`));
    });

    it("asks once more when another account has the number", async () => {
      const [first, second] = [await makePartner(), await makeFreelancer()];
      const idNumber = newNumber();
      await send(first, "partners");
      await verify(first, idNumber);
      await send(second, "talent");
      expect(await verify(second, idNumber)).toEqual({ success: false, error: "same_id", others: 1 });
      expect(await state(second)).toBe("submitted");
      expect(await verify(second, idNumber, { sameIdOk: true })).toMatchObject({ success: true });
      expect((await audit(second)).at(-1)).toMatchObject({ targetType: "freelancer", after: { sameIdAccepted: true } });
      const reviewed = await lib.listIdentityChecks("reviewed");
      expect(reviewed.filter(({ userId }) => [first, second].includes(userId)).map(({ sameId }) => sameId)).toEqual([1, 1]);
    });

    it("two admins at once: one decides, and an old page never undoes it", async () => {
      const id = await makePartner();
      await send(id, "partners");
      const { id: checkId, submittedAt } = await waiting(id);
      const other = await makeAdmin();
      const results = await Promise.all([
        lib.verifyIdentityCheck(admin, { checkId, submittedAt, idNumber: newNumber() }),
        lib.rejectIdentityCheck(other, { checkId, submittedAt, status: "submitted", reason: REASON }),
      ]);
      expect(results.filter((result) => result.success)).toHaveLength(1);
      expect(results).toContainEqual({ success: false, error: "changed" });
      expect(await audit(id)).toHaveLength(1);
    });

    it("tells a seller and a freelancer in their own product", async () => {
      const seller = await makeSeller();
      await send(seller, "tallaby_pay");
      await reject(seller);
      await send(seller, "tallaby_pay");
      await verify(seller);
      const bells = await d.db.select().from(d.sellerNotifications).where(and(eq(d.sellerNotifications.sellerId, seller), sql`type LIKE 'tallaby_pay_kyc%'`));
      expect(bells.map((bell) => bell.type).sort()).toEqual(["tallaby_pay_kyc_rejected", "tallaby_pay_kyc_verified"]);
      expect((await audit(seller)).every((row) => row.sellerId === seller)).toBe(true);

      const freelancer = await makeFreelancer();
      await send(freelancer, "talent");
      await reject(freelancer);
      expect(await talent.listTalentNotifications(freelancer)).toMatchObject([{ type: "identity_rejected", data: { title: REASON } }]);
    });
  });

  describe("the old tables (0268)", () => {
    const oldKyc = (sellerId: string, more: Partial<typeof d.tallabyPayKyc.$inferInsert> = {}) =>
      d.db.insert(d.tallabyPayKyc).values({ sellerId, legalName: "Omar Ali", idType: "national_id", idNumber: newNumber(), ...more });

    it("copies what the code before it still writes, and an admin decides on the sent number", async () => {
      const id = await makeSeller();
      const idNumber = newNumber();
      await oldKyc(id, { idNumber });
      const row = await waiting(id);
      expect(row).toMatchObject({ idNumber, hasPhotos: false, source: "tallaby_pay" });
      expect(await lib.openIdentityPhotos(admin, { checkId: row.id })).toEqual({ success: false, error: "no_photos" });
      // What the admin types is ignored: the person sent the number.
      expect(await lib.verifyIdentityCheck(admin, { checkId: row.id, submittedAt: row.submittedAt, idNumber: newNumber() })).toMatchObject({ success: true });
      expect(await checks(id)).toMatchObject([{ status: "verified", idNumber, legacy: "seller" }]);
    });

    it("sent again under the same id, it is another check to the admin", async () => {
      const id = await makeSeller();
      await oldKyc(id);
      const seen = await waiting(id);
      await d.db.execute(sql`UPDATE tallaby_pay_kyc SET submitted_at = submitted_at + interval '1 microsecond' WHERE seller_id = ${id}`);
      expect(await lib.verifyIdentityCheck(admin, { checkId: seen.id, submittedAt: seen.submittedAt })).toEqual({ success: false, error: "changed" });
    });

    it("keeps whoever was approved", async () => {
      const id = await makePartner(await makeSeller());
      await oldKyc(id, { status: "verified", verifiedAt: new Date().toISOString() });
      expect(await state(id)).toBe("verified");
      expect(await send(id, "partners")).toEqual({ success: false, error: "verified" });
    });
  });

  describe("forgetting", () => {
    it("an ID goes with the person's last account that uses it", async () => {
      const id = await makeFreelancer(await makePartner());
      await send(id, "partners");
      await d.db.execute(sql`SELECT close_partner_account(${id})`);
      expect(await checks(id)).toHaveLength(1);
      await d.db.update(d.freelancers).set({ deletedAt: new Date().toISOString() }).where(eq(d.freelancers.userId, id));
      expect(await checks(id)).toEqual([]);
    });

    it("the sweep deletes photos with no check and those refused 30 days ago, and keeps the rest", async () => {
      const [kept, refused] = [await makePartner(), await makePartner()];
      await send(kept, "partners");
      await send(refused, "partners");
      await reject(refused);
      const [lonely] = [await uploaded(kept)];
      const photos = [...stored.keys()].filter((path) => path.startsWith(kept) || path.startsWith(refused));
      for (const name of photos) await d.db.execute(sql`INSERT INTO storage.objects (bucket_id, name, created_at) VALUES ('identity-documents', ${name}, now() - interval '2 days')`);
      await lib.sweepIdentityPhotos();
      const left = () => photos.filter((path) => stored.has(path));
      expect(left().some((path) => path.includes(lonely.checkId))).toBe(false);
      expect(left()).toHaveLength(4);

      await d.db.update(d.identityChecks).set({ reviewedAt: sql`now() - interval '31 days'` }).where(eq(d.identityChecks.userId, refused));
      await lib.sweepIdentityPhotos();
      expect(left().every((path) => path.startsWith(kept))).toBe(true);
      expect(left()).toHaveLength(2);
      expect(await checks(refused)).toMatchObject([{ status: "rejected", frontPath: null, backPath: null }]);
      expect(await lib.openIdentityPhotos(admin, { checkId: (await checks(refused))[0]!.id })).toEqual({ success: false, error: "no_photos" });
    });
  });

  it("nobody but the server reads the checks or the bucket", async () => {
    const [table] = await d.db.execute<{ rls: boolean; policies: number; open: boolean }>(sql`
      SELECT c.relrowsecurity AS rls, (SELECT count(*)::int FROM pg_policies p WHERE p.tablename = 'identity_checks') AS policies,
             has_table_privilege('authenticated', c.oid, 'SELECT') OR has_table_privilege('anon', c.oid, 'SELECT') AS open
        FROM pg_class c WHERE c.oid = 'public.identity_checks'::regclass`);
    expect(table).toEqual({ rls: true, policies: 0, open: false });
    const [bucket] = await d.db.execute<{ public: boolean }>(sql`SELECT public FROM storage.buckets WHERE id = 'identity-documents'`);
    expect(bucket).toEqual({ public: false });
  });
});
