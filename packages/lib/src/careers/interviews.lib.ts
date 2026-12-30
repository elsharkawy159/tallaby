/** Interviews with an applicant (0245). Pure. */
import { z } from "zod";
import type { CalendarEvent } from "./calendar.lib";
import type { Words } from "./careers.lib";

export const INTERVIEW_KINDS = ["hr", "technical", "manager", "final", "other"] as const;
export const INTERVIEW_MODES = ["online", "in_person", "phone"] as const;
export const INTERVIEW_MINUTES = [15, 30, 45, 60, 90, 120, 180] as const;
/** Where applicants are, as in JOB_COUNTRIES. */
const ZONES = {
  "Africa/Cairo": { ar: "القاهرة", en: "Cairo" }, "Asia/Riyadh": { ar: "الرياض", en: "Riyadh" }, "Asia/Dubai": { ar: "دبي", en: "Dubai" }, "Asia/Kuwait": { ar: "الكويت", en: "Kuwait" }, "Asia/Qatar": { ar: "الدوحة", en: "Doha" },
  "Asia/Bahrain": { ar: "المنامة", en: "Manama" }, "Asia/Muscat": { ar: "مسقط", en: "Muscat" }, "Asia/Amman": { ar: "عمّان", en: "Amman" }, "Africa/Casablanca": { ar: "الدار البيضاء", en: "Casablanca" }, "Africa/Tunis": { ar: "تونس", en: "Tunis" },
  "Europe/London": { ar: "لندن", en: "London" }, "Europe/Berlin": { ar: "برلين", en: "Berlin" }, "America/New_York": { ar: "نيويورك", en: "New York" },
} satisfies Record<string, Words>;
type Zone = keyof typeof ZONES;
export const INTERVIEW_ZONES = Object.keys(ZONES) as [Zone, ...Zone[]];
export const TEAM_ZONE: Zone = "Africa/Cairo";
export const zoneCity = (timezone: string): Words => ZONES[timezone as Zone] ?? { ar: timezone, en: timezone };

export type InterviewKind = (typeof INTERVIEW_KINDS)[number];
export type InterviewMode = (typeof INTERVIEW_MODES)[number];
export type InterviewStatus = "scheduled" | "cancelled" | "done" | "no_show";
export type InterviewReply = "confirmed" | "change";

const isWebLink = (text: string) => {
  try {
    return ["https:", "http:"].includes(new URL(text).protocol);
  } catch {
    return false;
  }
};

const WALL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export const interviewSchema = z
  .object({
    kind: z.enum(INTERVIEW_KINDS),
    mode: z.enum(INTERVIEW_MODES),
    /** The clock in `timezone`: 2027-01-05T14:30 */
    at: z.string().regex(WALL),
    minutes: z.number().int().min(10).max(480),
    timezone: z.enum(INTERVIEW_ZONES),
    place: z.string().trim().max(500),
    instructions: z.string().trim().max(2000),
    interviewers: z.array(z.uuid()).min(1).max(10).transform((ids) => [...new Set(ids)]),
  })
  .refine(({ mode, place }) => (mode === "online" ? isWebLink(place) : mode === "phone" || place !== ""));
export type InterviewInput = z.input<typeof interviewSchema>;

/* ── Clocks ────────────────────────────────────────────────────────────── */

/** Making one is slow, so each zone's is kept. */
const clocks = new Map<string, Intl.DateTimeFormat>();
function clockIn(timezone: string): Intl.DateTimeFormat {
  let clock = clocks.get(timezone);
  if (!clock) clocks.set(timezone, (clock = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })));
  return clock;
}

/** What a clock in this zone shows: "2027-01-05T14:30". */
export function wallTime(at: number | string, timezone: string): string {
  const parts = Object.fromEntries(clockIn(timezone).formatToParts(new Date(at)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** The moment a clock in this zone shows that time. Null when it never does: the hour skipped when summer time begins, or no such day. */
export function momentAt(wall: string, timezone: string): number | null {
  if (!WALL.test(wall)) return null;
  const target = Date.parse(`${wall}:00Z`);
  if (Number.isNaN(target)) return null;
  // The zone is at most a day away; its offset is read near the answer, then once more in case the clocks change in between.
  let at = target;
  for (let round = 0; round < 2; round++) at += target - Date.parse(`${wallTime(at, timezone)}:00Z`);
  return wallTime(at, timezone) === wall ? at : null;
}

/** "Tuesday 5 January 2027" and "2:30 pm", in this zone. */
export function interviewTime(at: string, timezone: string, locale: string): { day: string; time: string } {
  const intl = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
  const show = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl, { timeZone: timezone, ...options }).format(new Date(at));
  return { day: show({ weekday: "long", day: "numeric", month: "long", year: "numeric" }), time: show({ hour: "numeric", minute: "2-digit", hour12: true }) };
}

const HOUR = 3_600_000;
/** When to remind people: a day before, or 3 hours before when it was arranged late. Null: too close to need it. */
export function reminderAt(startsAt: number, now: number): number | null {
  const ahead = startsAt - now;
  if (ahead > 36 * HOUR) return startsAt - 24 * HOUR;
  return ahead > 8 * HOUR ? startsAt - 3 * HOUR : null;
}

type Entry = { id: string; sequence: number; startsAt: string; minutes: number; place: string; instructions: string };
/** The interview as a calendar entry, the same in every copy. No names: a calendar can't be erased from here. */
export const interviewEvent = (interview: Entry, job: string, url: string, locale: string, more: Pick<CalendarEvent, "cancelled" | "invite">): CalendarEvent => ({
  uid: `interview-${interview.id}@careers.tallaby.com`, sequence: interview.sequence, startsAt: interview.startsAt, minutes: interview.minutes,
  title: locale === "ar" ? `مقابلة في طلبي: ${job}` : `Tallaby interview: ${job}`,
  description: [interview.instructions, url].filter(Boolean).join("\n\n"), location: interview.place, url, ...more,
});

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const addDays = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * 24 * HOUR).toISOString().slice(0, 10);
/** The Saturday that starts the week of this day, or of today in Cairo when it isn't one. */
export function weekStart(day: unknown, now: number): string {
  const wanted = typeof day === "string" && DAY_RE.test(day) && !Number.isNaN(Date.parse(day)) ? day : wallTime(now, TEAM_ZONE).slice(0, 10);
  return addDays(wanted, -((new Date(`${wanted}T00:00:00Z`).getUTCDay() + 1) % 7));
}
/** Midnight in Cairo. Summer time begins at midnight there, so that day starts at 01:00. */
export const dayStart = (day: string): number => momentAt(`${day}T00:00`, TEAM_ZONE) ?? momentAt(`${day}T01:00`, TEAM_ZONE)!;
