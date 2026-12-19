import type { OwnMediaBuyerProfile } from "@workspace/lib/media-buyers";

/** Message keys under `mediaBuyers.errors`; the server never sends raw errors. */
export type MediaBuyerErrorKey =
  | "unauthenticated"
  | "rateLimited"
  | "invalidInput"
  | "invalidPhoto"
  | "emailNotConfirmed"
  | "notFound"
  | "invalidState"
  | "generic";

export type MediaBuyerActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: MediaBuyerErrorKey };

export type MediaBuyerLoadResult = { signedIn: false } | { signedIn: true; email: string; profile: OwnMediaBuyerProfile | null };

export type MediaBuyerPhotoTicket = { path: string; token: string };
