import { defineApp } from "../manifest";

/**
 * Countdown bar (F-124k, 2026-12-26): a message and the time left until a real
 * date, above the store's header. Installed through `store_app_installs`;
 * settings in `stores.settings.countdownBar` (`@workspace/lib/stores/countdown-bar`).
 */
export default defineApp({
  id: "countdown_bar",
  slug: "countdown-bar",
  kind: "app",
  category: "marketing",
  mechanism: "widget",
  name: { ar: "شريط العد التنازلي", en: "Countdown bar" },
  vendor: { ar: "طلبي", en: "Tallaby" },
  summary: {
    ar: "شريط أعلى متجرك يعدّ الوقت المتبقي على نهاية عرضك.",
    en: "A bar at the top of your store that counts down to the end of your offer.",
  },
  description: {
    ar: "اكتب رسالة عرضك وموعد نهايته، فيظهر شريط أعلى صفحات متجرك بالأيام والساعات والدقائق المتبقية. اختر لونه والصفحة التي يفتحها. يختفي وحده عندما ينتهي العرض.",
    en: "Write your offer's message and when it ends, and a bar shows the days, hours and minutes left at the top of your store's pages. Choose its color and the page it opens. It goes away by itself when the offer ends.",
  },
  highlights: [
    { ar: "موعد نهاية حقيقي", en: "A real end date" },
    { ar: "يختفي وحده عند انتهاء العرض", en: "Goes away when the offer ends" },
    { ar: "يفتح الصفحة التي تختارها", en: "Opens the page you choose" },
  ],
  keywords: ["countdown timer", "countdown", "urgency", "sale timer", "announcement bar", "flash sale", "offer bar"],
  icon: { background: "#FDEDE8", foreground: "#145163" },
  screenshots: [],
  pricing: { model: "free" },
  plans: ["free", "pro"],
  developer: "tallaby",
  status: "live",
  installMode: "toggle",
  settingsRoute: "countdown_bar",
  surfaces: [],
});
