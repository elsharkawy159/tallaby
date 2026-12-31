import { z } from "zod";

/**
 * Per-store ShipBlu settings (ROADMAP.md F-210). Pure. They live in
 * `store_integrations.config` (shown in the dashboard); the API key and the
 * webhook token are in `credentials_encrypted`.
 */

/** ShipBlu's flyers, small to extra large. Its other sizes are refused on orders. */
export const SHIPBLU_PACKAGE_SIZES = [1, 2, 3, 4] as const;
export type ShipbluPackageSize = (typeof SHIPBLU_PACKAGE_SIZES)[number];

export const SHIPBLU_NOTE_MAX = 200;

export type ShipbluSettings = {
  size: ShipbluPackageSize;
  allowToOpenPackage: boolean;
  /** Ask ShipBlu to collect the package as soon as the shipment is created. */
  requestPickup: boolean;
  /** Added to every shipment's notes. */
  note: string;
  /** The key's last 4 characters, so the seller can tell keys apart. */
  keyHint: string | null;
  /** The webhook we made on their account, so it is reused and removed. */
  webhookId: number | null;
};

export function isShipbluPackageSize(value: unknown): value is ShipbluPackageSize {
  return (SHIPBLU_PACKAGE_SIZES as readonly unknown[]).includes(value);
}

/** Reads stored settings, falling back to the default for anything missing or invalid. */
export function readShipbluSettings(config: unknown): ShipbluSettings {
  const source = config && typeof config === "object" ? (config as Record<string, unknown>) : {};
  return {
    size: isShipbluPackageSize(source.size) ? source.size : 1,
    allowToOpenPackage: source.allowToOpenPackage === true,
    requestPickup: source.requestPickup !== false,
    note: typeof source.note === "string" && source.note.length <= SHIPBLU_NOTE_MAX ? source.note : "",
    keyHint: typeof source.keyHint === "string" && source.keyHint.length <= 4 ? source.keyHint || null : null,
    webhookId: Number.isInteger(source.webhookId) ? (source.webhookId as number) : null,
  };
}

/** Only rejects obvious paste mistakes. The word ShipBlu's docs put before the key is dropped. */
const apiKeySchema = z
  .string()
  .trim()
  .max(512)
  .transform((value) => value.replace(/^Api-Key\s+/i, ""))
  .refine((value) => value === "" || /^[\x21-\x7e]{16,512}$/.test(value));

/** The pasted key; an empty string means "keep the saved key". */
export function validateShipbluKeyInput(raw: unknown): { success: true; apiKey: string } | { success: false; error: "invalid_key" } {
  const parsed = apiKeySchema.safeParse(raw ?? "");
  return parsed.success ? { success: true, apiKey: parsed.data } : { success: false, error: "invalid_key" };
}

const settingsSchema = z
  .object({
    size: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    allowToOpenPackage: z.boolean(),
    requestPickup: z.boolean(),
    note: z.string().trim().max(SHIPBLU_NOTE_MAX),
  })
  .partial()
  .strict();

export type ShipbluSettingsInput = z.infer<typeof settingsSchema>;

/** A partial settings update from the dashboard; unknown keys are rejected. */
export function validateShipbluSettingsInput(
  raw: unknown,
): { success: true; data: ShipbluSettingsInput } | { success: false; error: "invalid_settings" } {
  const parsed = settingsSchema.safeParse(raw);
  return parsed.success ? { success: true, data: parsed.data } : { success: false, error: "invalid_settings" };
}
