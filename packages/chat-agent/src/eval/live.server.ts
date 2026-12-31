import { readFileSync } from "node:fs";
import path from "node:path";

function loadKey(): boolean {
  const name = "GOOGLE_GENERATIVE_AI_API_KEY";
  if (process.env[name]?.trim()) return true;
  try {
    const value = new RegExp(`^${name}=(.*)$`, "m").exec(readFileSync(path.resolve(__dirname, "../../../../apps/dashboard/.env"), "utf8"))?.[1]?.trim().replace(/^["']|["']$/g, "");
    if (value) process.env[name] = value;
    return Boolean(value);
  } catch {
    return false;
  }
}

function localDatabase(): boolean {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || url !== process.env.DATABASE_URL) return false;
  return ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
}

/** The live tests call the real model: only when asked for, with a key, and only on the local test database. */
export const canRunLive = (): boolean => process.env.CHAT_COST === "live" && localDatabase() && loadKey();
