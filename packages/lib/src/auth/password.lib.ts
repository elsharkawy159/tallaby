export const PASSWORD_MIN = 8;

/** bcrypt, which Supabase uses, reads 72 bytes; longer passwords are refused, never cut. */
export const isPassword = (value: unknown): value is string => typeof value === "string" && value.length >= PASSWORD_MIN && new TextEncoder().encode(value).length <= 72;
