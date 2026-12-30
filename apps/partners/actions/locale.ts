"use server";

import { cookies } from "next/headers";
import { LOCALE_COOKIE, resolveLocale } from "@/i18n/routing";

/** Remembers the language someone picked. The page language itself comes from the address. */
export async function setLocale(locale: string) {
  (await cookies()).set(LOCALE_COOKIE, resolveLocale(locale), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
