export type Messages = { [key: string]: string | Messages };

const isObject = (value: unknown): value is Messages =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Merges namespaces key by key, so a file can add to a namespace without replacing it. "extra" wins. */
export function deepMergeMessages(base: Messages, extra: Messages): Messages {
  const merged: Messages = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const current = merged[key];
    merged[key] = isObject(current) && isObject(value) ? deepMergeMessages(current, value) : value;
  }
  return merged;
}

/** The prefix of the en.json words in a store language's shared UI words (`STOREFRONT_UI_MESSAGE_PREFIX` in @workspace/lib). */
const MESSAGE_PREFIX = "msg.";

/**
 * The `msg.<dotted.key>` words of a store language as nested messages, keeping
 * only keys that are a string in `base` (English): a word for a key en.json
 * dropped or turned into a namespace is ignored, so the merge never breaks a
 * namespace. Other keys (`section.*`, `liquid.*`) aren't messages.
 */
export function nestStorefrontWords(base: Messages, words: Readonly<Record<string, string>>): Messages {
  const out: Messages = {};
  for (const [fullKey, value] of Object.entries(words)) {
    if (!fullKey.startsWith(MESSAGE_PREFIX) || typeof value !== "string" || !value) continue;
    const path = fullKey.slice(MESSAGE_PREFIX.length).split(".");
    let source: Messages | string | undefined = base;
    for (const part of path) source = isObject(source) && Object.hasOwn(source, part) ? source[part] : undefined;
    if (typeof source !== "string") continue;
    let target = out;
    for (const part of path.slice(0, -1)) {
      if (!isObject(target[part])) target[part] = {};
      target = target[part] as Messages;
    }
    target[path[path.length - 1]!] = value;
  }
  return out;
}
