import { cache } from "react";
import { cacheLife } from "next/cache";
import { CART_REMINDER_APPS, type CartReminderApp } from "@workspace/lib/cart-reminders";
import { isSwitchOn } from "@workspace/lib/stores/switches/server";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";
import { appList } from "./apps-catalog";

/** The cart reminder apps that are on in Admin (F-158). A failed read shows them as coming. */
async function getCartReminderApps(): Promise<CartReminderApp[]> {
  "use cache";
  cacheLife("tenMinutes");
  try {
    const apps = Object.values(CART_REMINDER_APPS);
    const on = await Promise.all(apps.map((key) => isSwitchOn(key)));
    return apps.filter((_, index) => on[index]);
  } catch (error) {
    console.error("[marketing] cart reminder switches failed", error);
    return [];
  }
}

/**
 * Every app in one language. The Admin switches of Tallaby Pay and of the cart
 * reminders are the only things on apps.tallaby.com that change without a
 * deploy: they are kept 10 minutes (`tenMinutes`, the pages' old
 * `revalidate = 600`), so the pages stay static.
 */
export const getApps = cache(async (locale: string) => {
  const [tallabyPay, cartReminders] = await Promise.all([getTallabyPayFacts("tenMinutes"), getCartReminderApps()]);
  return appList(locale, { tallabyPayLive: tallabyPay?.live === true, cartReminders });
});
