"use client";

import { z } from "zod";

import { encodeJpeg } from "../images/shrink.client";
import { ID_PHOTO_MAX_BYTES, IDENTITY_BUCKET, idPhotoProblem, idSides, legalNameSchema, type IdPhotoProblem, type IdPhotoType, type IdSide, type IdType, type IdUploadInput } from "./identity.lib";

export type IdPhotos = Partial<Record<IdSide, File>>;

/** What a form needs before anything is uploaded. Its keys are the names of the fields. */
export const identityFormSchema = (idType: IdType) =>
  z.object({ legalName: legalNameSchema, ...Object.fromEntries(idSides(idType).map((side) => [side, z.instanceof(File)])) });

type Signed = { error: null; checkId: string; uploads: { side: IdSide; path: string; token: string }[] };
type Refused<R> = Exclude<R, Signed> extends { error: infer E } ? Exclude<E, null> : never;

/** The longest side: the small print of an ID stays readable. */
const MAX_SIDE = 2600;

/** A new JPEG is upright, a few hundred KB, and without where the photo was taken. A photo the browser can't draw is sent as it is. */
async function prepare(file: File): Promise<File> {
  try {
    const blob = await encodeJpeg(file, { maxSide: MAX_SIDE, qualities: [0.9, 0.75], maxBytes: ID_PHOTO_MAX_BYTES });
    return blob ? new File([blob], "id.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** The request of supabase-js `uploadToSignedUrl`, which never replaces a file. The anon key is public. */
async function put(path: string, token: string, file: File): Promise<void> {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const body = new FormData();
  body.append("cacheControl", "0");
  body.append("", file);
  const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/upload/sign/${IDENTITY_BUCKET}/${path}?token=${encodeURIComponent(token)}`, {
    method: "PUT",
    headers: { apikey: key, authorization: `Bearer ${key}`, "x-upsert": "false" },
    body,
  });
  if (!response.ok) throw new Error(`upload ${response.status}`);
}

/** Sends the photos to the addresses `sign` gives, and answers with what the form names them by. Never throws. */
export async function uploadIdPhotos<R extends Signed | { error: string }>(
  idType: IdType,
  files: IdPhotos,
  sign: (input: IdUploadInput) => Promise<R>,
): Promise<{ error: null; checkId: string; photos: { front: IdPhotoType; back?: IdPhotoType } } | { error: Refused<R> | "upload_failed" | `photo_${IdPhotoProblem}` }> {
  try {
    const sides = idSides(idType);
    const ready = Object.fromEntries(await Promise.all(sides.map(async (side) => [side, await prepare(files[side]!)] as const))) as Record<IdSide, File>;
    for (const side of sides) {
      const problem = idPhotoProblem(ready[side]);
      if (problem) return { error: `photo_${problem}` };
    }
    const named = <T>(value: (file: File) => T) => Object.fromEntries(sides.map((side) => [side, value(ready[side])])) as { front: T; back?: T };
    const signed = await sign({ idType, photos: named((file) => ({ type: file.type as IdPhotoType, size: file.size })) });
    if (!("uploads" in signed)) return { error: signed.error as Refused<R> };
    await Promise.all(signed.uploads.map(({ side, path, token }) => put(path, token, ready[side])));
    return { error: null, checkId: signed.checkId, photos: named((file) => file.type as IdPhotoType) };
  } catch {
    return { error: "upload_failed" };
  }
}
