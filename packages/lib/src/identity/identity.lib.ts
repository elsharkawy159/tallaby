/**
 * Rules of the ID check (ROADMAP.md F-217, 0268): one check with photos for
 * Partners, Tallaby Pay and Talent. Pure, safe on the client.
 */
import { z } from "zod";

import { asciiDigits, isEgyptianNationalId } from "../tallaby-pay/payouts.lib";

export const IDENTITY_BUCKET = "identity-documents";
/** Also the bucket's own limits (0268). */
export const ID_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const ID_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type IdPhotoType = (typeof ID_PHOTO_TYPES)[number];
const EXTENSIONS: Record<IdPhotoType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const ID_TYPES = ["national_id", "passport", "commercial_register"] as const;
export type IdType = (typeof ID_TYPES)[number];
export type IdentitySource = "partners" | "tallaby_pay" | "talent";
export type IdentityStatus = "submitted" | "verified" | "rejected";

/** A commercial register names a business, not a person: only Tallaby Pay takes one. */
export const idTypesFor = (source: IdentitySource): readonly IdType[] => (source === "tallaby_pay" ? ID_TYPES : ["national_id", "passport"]);

export type IdSide = "front" | "back";
/** A passport's photo page and a commercial register are one photo, kept as the front. */
export const idSides = (type: IdType): readonly IdSide[] => (type === "national_id" ? ["front", "back"] : ["front"]);

export const idPhotoPath = (userId: string, checkId: string, side: IdSide, type: IdPhotoType) =>
  `${userId.toLowerCase()}/${checkId.toLowerCase()}/${side}.${EXTENSIONS[type]}`;

export type IdPhotoProblem = "type" | "size";
export function idPhotoProblem(file: { type: string; size: number }): IdPhotoProblem | null {
  if (!(ID_PHOTO_TYPES as readonly string[]).includes(file.type)) return "type";
  return Number.isSafeInteger(file.size) && file.size > 0 && file.size <= ID_PHOTO_MAX_BYTES ? null : "size";
}

/** What the first bytes of a file really are. */
export function idPhotoTypeOf(head: Uint8Array): IdPhotoType | null {
  const starts = (bytes: number[], at = 0) => bytes.every((byte, i) => head[at + i] === byte);
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  return starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8) ? "image/webp" : null;
}

// Text pasted from WhatsApp carries invisible format characters. U+200C stays inside names: Persian words use it.
export const cleanName = (s: string) =>
  s
    .replace(/(?!\u200C)\p{Cf}/gu, "")
    .replace(/^[\s\u200C]+|[\s\u200C]+$/g, "")
    .replace(/\s+/g, " ");

export const legalNameSchema = z.string().max(400).transform(cleanName).pipe(z.string().min(2).max(200));

const photo = z.object({ type: z.enum(ID_PHOTO_TYPES), size: z.number().int().positive().max(ID_PHOTO_MAX_BYTES) });
const hasEverySide = (v: { idType: IdType; photos: Partial<Record<IdSide, unknown>> }) => idSides(v.idType).every((side) => v.photos[side]);

/** Which photos are about to be uploaded. */
export const idUploadSchema = z
  .object({ idType: z.enum(ID_TYPES), photos: z.object({ front: photo, back: photo.optional() }) })
  .refine(hasEverySide, { path: ["photos"] });
export type IdUploadInput = z.input<typeof idUploadSchema>;

/** The form, once its photos are uploaded. Nothing here names a person or a path. */
export const identitySchema = z
  .object({
    checkId: z.uuid(),
    legalName: legalNameSchema,
    idType: z.enum(ID_TYPES),
    photos: z.object({ front: z.enum(ID_PHOTO_TYPES), back: z.enum(ID_PHOTO_TYPES).optional() }),
  })
  .refine(hasEverySide, { path: ["photos"] });
export type IdentityInput = z.input<typeof identitySchema>;

/** The number an admin reads from the photo, as it is stored and compared. Null when it can't be one. */
export function parseIdNumber(type: IdType, value: unknown): string | null {
  if (typeof value !== "string" || value.length > 80) return null;
  const typed = asciiDigits(value).replace(/\p{Cf}/gu, "");
  if (type === "commercial_register") {
    const number = typed.trim().replace(/\s+/g, " ");
    return /^[A-Za-z0-9؀-ۿ][A-Za-z0-9؀-ۿ /-]{0,39}$/.test(number) ? number : null;
  }
  const number = typed.replace(/[\s-]+/g, "").toUpperCase();
  if (type === "national_id") return isEgyptianNationalId(number) ? number : null;
  return /^[A-Z0-9]{6,20}$/.test(number) ? number : null;
}

export type IdentityScope = "personal" | "any";
export type IdentityRow = { status: string; idType: string; legalName: string; idNumber: string | null; rejectionReason: string | null; submittedAt: string };
export type IdentityState = {
  state: "missing" | IdentityStatus;
  legalName: string | null;
  idType: IdType | null;
  idLast4: string | null;
  /** Why the last one was refused. */
  reason: string | null;
  /** Every approved name: a person's and their business's. */
  verifiedNames: string[];
};

/**
 * What a person's checks come to: an approved one, else a waiting one, else the
 * newest refusal. `personal` leaves out a commercial register.
 */
export function identityStateOf(rows: readonly IdentityRow[], scope: IdentityScope): IdentityState {
  const counted = rows
    .filter((row) => scope === "any" || row.idType !== "commercial_register")
    .sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
  const verified = counted.filter((row) => row.status === "verified");
  const row = verified[0] ?? counted.find(({ status }) => status === "submitted") ?? counted[0];
  if (!row) return { state: "missing", legalName: null, idType: null, idLast4: null, reason: null, verifiedNames: [] };
  return {
    state: row.status as IdentityStatus,
    legalName: row.legalName,
    idType: row.idType as IdType,
    idLast4: row.idNumber?.slice(-4) ?? null,
    reason: row.status === "rejected" ? row.rejectionReason : null,
    verifiedNames: verified.map(({ legalName }) => legalName),
  };
}
