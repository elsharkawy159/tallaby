import { describe, expect, it } from "vitest";
import {
  ID_PHOTO_MAX_BYTES,
  idPhotoPath,
  idPhotoProblem,
  idPhotoTypeOf,
  identitySchema,
  identityStateOf,
  idTypesFor,
  idUploadSchema,
  legalNameSchema,
  parseIdNumber,
  type IdentityRow,
} from "./identity.lib";

const CHECK = "6f1c8f9e-0000-4000-8000-000000000001";

describe("photos", () => {
  it("takes JPG, PNG and WebP up to 10 MB", () => {
    expect(idPhotoProblem({ type: "image/jpeg", size: ID_PHOTO_MAX_BYTES })).toBeNull();
    expect(idPhotoProblem({ type: "image/webp", size: ID_PHOTO_MAX_BYTES + 1 })).toBe("size");
    expect(idPhotoProblem({ type: "image/png", size: 0 })).toBe("size");
    for (const type of ["image/svg+xml", "application/pdf", "image/heic", ""]) expect(idPhotoProblem({ type, size: 5 })).toBe("type");
  });

  it("reads the type from the bytes", () => {
    const bytes = (...list: number[]) => Uint8Array.from(list);
    expect(idPhotoTypeOf(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(idPhotoTypeOf(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(idPhotoTypeOf(new TextEncoder().encode("RIFF1234WEBP"))).toBe("image/webp");
    for (const text of ["RIFF1234WAVE", "<svg>", "%PDF-1.7", ""]) expect(idPhotoTypeOf(new TextEncoder().encode(text))).toBeNull();
  });

  it("keeps a folder per person and per check", () => {
    expect(idPhotoPath("ABC", CHECK, "front", "image/jpeg")).toBe(`abc/${CHECK}/front.jpg`);
  });

  it("needs both sides of a national ID and one photo of anything else", () => {
    const front = { type: "image/png", size: 10 };
    expect(idUploadSchema.safeParse({ idType: "national_id", photos: { front } }).success).toBe(false);
    expect(idUploadSchema.safeParse({ idType: "national_id", photos: { front, back: front } }).success).toBe(true);
    expect(idUploadSchema.safeParse({ idType: "passport", photos: { front } }).success).toBe(true);
    const form = { checkId: CHECK, legalName: "Omar Ali", idType: "national_id", photos: { front: "image/png" } };
    expect(identitySchema.safeParse(form).success).toBe(false);
    expect(identitySchema.safeParse({ ...form, photos: { front: "image/png", back: "image/webp" } }).success).toBe(true);
    expect(identitySchema.safeParse({ ...form, idType: "passport", checkId: "../../x" }).success).toBe(false);
  });
});

it("a commercial register is only for Tallaby Pay", () => {
  expect(idTypesFor("tallaby_pay")).toContain("commercial_register");
  for (const source of ["partners", "talent"] as const) expect(idTypesFor(source)).toEqual(["national_id", "passport"]);
});

describe("legalNameSchema", () => {
  it("tidies the name and drops invisible marks, keeping the one inside Persian words", () => {
    expect(legalNameSchema.parse("  Mona   Said ")).toBe("Mona Said");
    expect(legalNameSchema.parse("\u200FMona\u2069 Said\u200E")).toBe("Mona Said");
    expect(legalNameSchema.parse("علی\u200Cرضا")).toBe("علی\u200Cرضا");
    for (const name of [" M ", "\u200E\u200E", "M".repeat(201)]) expect(legalNameSchema.safeParse(name).success).toBe(false);
  });
});

describe("parseIdNumber", () => {
  it("saves a national ID in Latin digits, without spaces and marks", () => {
    for (const typed of ["٢٩٨٠١٠١٠١٢٣٤٥٦", "۲۹۸۰۱۰۱ ۰۱۲۳-۴۵۶", "\u200F29801010123456\u2069"]) expect(parseIdNumber("national_id", typed)).toBe("29801010123456");
  });

  it("refuses one that can't be real", () => {
    for (const typed of ["2980101012345", "2980101012345A", "19801010123456", "29813010123456", "", null, undefined]) expect(parseIdNumber("national_id", typed)).toBeNull();
  });

  it("saves a passport in capitals, 6 to 20 letters and digits", () => {
    expect(parseIdNumber("passport", " a1234567 ")).toBe("A1234567");
    for (const typed of ["A1234", "A".repeat(21), "A12345_7"]) expect(parseIdNumber("passport", typed)).toBeNull();
  });

  it("keeps how a commercial register is written", () => {
    expect(parseIdNumber("commercial_register", " 12345  /  Cairo ")).toBe("12345 / Cairo");
    expect(parseIdNumber("commercial_register", "<script>")).toBeNull();
  });
});

describe("identityStateOf", () => {
  const row = (status: string, at: number, more: Partial<IdentityRow> = {}): IdentityRow => ({
    status, idType: "national_id", legalName: `Name ${at}`, idNumber: null, rejectionReason: status === "rejected" ? `Reason ${at}` : null, submittedAt: new Date(at * 1000).toISOString(), ...more,
  });

  it("an approved one beats a waiting one, which beats the newest refusal", () => {
    expect(identityStateOf([], "any")).toMatchObject({ state: "missing", verifiedNames: [] });
    expect(identityStateOf([row("rejected", 1), row("rejected", 2)], "any")).toMatchObject({ state: "rejected", reason: "Reason 2" });
    expect(identityStateOf([row("rejected", 9), row("submitted", 1)], "any")).toMatchObject({ state: "submitted", reason: null });
    expect(identityStateOf([row("rejected", 9), row("submitted", 8), row("verified", 1, { idNumber: "29801011234567" })], "any")).toMatchObject({ state: "verified", idLast4: "4567", reason: null });
  });

  it("a business counts only in Tallaby Pay", () => {
    const rows = [row("verified", 2, { idType: "commercial_register", legalName: "Acme" }), row("verified", 1, { legalName: "Omar" })];
    expect(identityStateOf(rows.slice(0, 1), "personal").state).toBe("missing");
    expect(identityStateOf(rows, "personal").verifiedNames).toEqual(["Omar"]);
    expect(identityStateOf(rows, "any").verifiedNames).toEqual(["Acme", "Omar"]);
  });
});
