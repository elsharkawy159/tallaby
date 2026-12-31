/** One-time tokens that are only ever in an email (ROADMAP.md F-202d). The database has their hash. Server-only. */
import { createHash, randomBytes } from "node:crypto";

/** SHA-256, hex. */
export const hashOf = (text: string) => createHash("sha256").update(text).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const isToken = (value: unknown): value is string => typeof value === "string" && /^[\w-]{43}$/.test(value);
