import { formatDate } from "@/lib/i18n/format";

const DAY_MS = 86_400_000;

/**
 * When the weekly AI credits come back (`AiCreditStatus.resetsAt`, Saturday 00:00
 * Cairo): the whole days left, at least 1 while it is still ahead, and the exact day
 * and time in the seller's language. The time is shown in Cairo time, like every
 * dashboard day, so the server and the browser render the same text.
 */
export function aiCreditsReset(resetsAt: string | null | undefined, locale: string, now: Date = new Date()): { days: number; date: string } | null {
  if (!resetsAt) return null;
  const at = new Date(resetsAt);
  if (Number.isNaN(at.getTime())) return null;
  const days = Math.max(1, Math.ceil((at.getTime() - now.getTime()) / DAY_MS));
  const date = formatDate(at, locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Cairo",
  });
  return { days, date };
}
