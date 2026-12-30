import { describe, expect, it } from "vitest";
import { calendarFile, type CalendarEvent } from "./calendar.lib";
import { dayStart, interviewSchema, momentAt, reminderAt, wallTime, weekStart, INTERVIEW_ZONES } from "./interviews.lib";

const iso = (at: number | null) => at && new Date(at).toISOString();

describe("clocks", () => {
  it("reads a clock in its own zone, in winter and in summer", () => {
    expect(iso(momentAt("2027-01-05T14:30", "Africa/Cairo"))).toBe("2027-01-05T12:30:00.000Z");
    expect(iso(momentAt("2027-07-05T14:30", "Africa/Cairo"))).toBe("2027-07-05T11:30:00.000Z");
    expect(iso(momentAt("2027-07-05T14:30", "America/New_York"))).toBe("2027-07-05T18:30:00.000Z");
  });

  it("goes there and back for every zone, all year", () => {
    for (const zone of INTERVIEW_ZONES)
      for (let at = Date.parse("2027-01-01T00:30:00Z"); at < Date.parse("2028-01-01T00:00:00Z"); at += 11 * 3_600_000) {
        const wall = wallTime(at, zone);
        expect(wallTime(momentAt(wall, zone)!, zone)).toBe(wall);
      }
  });

  it("refuses an hour that doesn't exist", () => {
    // Summer time begins in Cairo on the last Friday of April, at midnight.
    expect(momentAt("2027-04-30T00:30", "Africa/Cairo")).toBeNull();
    expect(momentAt("2027-02-31T10:00", "Africa/Cairo")).toBeNull();
    expect(momentAt("soon", "Africa/Cairo")).toBeNull();
  });

  it("starts the week on Saturday", () => {
    const now = Date.parse("2027-01-06T22:30:00Z"); // Thursday 7 January, 00:30 in Cairo
    expect(weekStart(undefined, now)).toBe("2027-01-02");
    expect(weekStart("2027-01-08", now)).toBe("2027-01-02");
    expect(weekStart("2027-01-09", now)).toBe("2027-01-09");
    expect(weekStart("nonsense", now)).toBe("2027-01-02");
    expect(iso(dayStart("2027-01-02"))).toBe("2027-01-01T22:00:00.000Z");
    expect(iso(dayStart("2027-04-30"))).toBe("2027-04-29T22:00:00.000Z");
  });

  it("reminds a day before, later when arranged late, or not at all", () => {
    const hours = (n: number) => n * 3_600_000;
    expect(reminderAt(hours(72), 0)).toBe(hours(48));
    expect(reminderAt(hours(20), 0)).toBe(hours(17));
    expect(reminderAt(hours(5), 0)).toBeNull();
  });
});

describe("what an interview needs", () => {
  const base = { kind: "hr", mode: "online", at: "2027-01-05T14:30", minutes: 30, timezone: "Africa/Cairo", place: "https://meet.example/abc", instructions: "", interviewers: ["11111111-1111-4111-8111-111111111111"] };
  const fits = (over: object) => interviewSchema.safeParse({ ...base, ...over }).success;
  it("needs a real link online and an address in person", () => {
    expect(fits({})).toBe(true);
    expect(fits({ place: "" })).toBe(false);
    expect(fits({ place: "javascript:alert(1)" })).toBe(false);
    expect(fits({ mode: "in_person", place: " " })).toBe(false);
    expect(fits({ mode: "phone", place: "" })).toBe(true);
    expect(fits({ interviewers: [] })).toBe(false);
  });
});

describe("calendar file", () => {
  const event: CalendarEvent = { uid: "interview-1@careers.tallaby.com", sequence: 2, startsAt: "2027-01-05T12:30:00.000Z", minutes: 45, title: "مقابلة: مصمم, أول; \\ جزء", description: "سطر\nEND:VEVENT\r\nATTENDEE:mailto:x@example.test", location: "https://meet.example/abc", url: "https://careers.tallaby.com/my-applications/1", cancelled: false, invite: { organizer: { name: 'Tallaby "HR"', email: "info@tallaby.com" }, attendee: "a@example.test" } };
  const lines = (file: string) => file.replace(/\r\n /g, "").split("\r\n");

  it("says when, in universal time, and which copy is newer", () => {
    const file = lines(calendarFile(event, 0));
    expect(file).toEqual(expect.arrayContaining(["METHOD:REQUEST", "SEQUENCE:2", "DTSTART:20270105T123000Z", "DTEND:20270105T131500Z", "STATUS:CONFIRMED"]));
  });
  it("keeps text from becoming lines of its own", () => {
    const file = lines(calendarFile(event, 0));
    expect(file).toContain("SUMMARY:مقابلة: مصمم\\, أول\\; \\\\ جزء");
    expect(file.filter((line) => line === "END:VEVENT")).toHaveLength(1);
    expect(file.filter((line) => line.startsWith("ATTENDEE"))).toHaveLength(1);
  });
  it("folds long lines by bytes without breaking a letter", () => {
    const raw = calendarFile({ ...event, description: "ش".repeat(300) + "😀".repeat(40) }, 0);
    for (const line of raw.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(lines(raw)).toContain(`DESCRIPTION:${"ش".repeat(300)}${"😀".repeat(40)}`);
  });
  it("cancels by email, and is a plain copy to save otherwise", () => {
    expect(lines(calendarFile({ ...event, cancelled: true }, 0))).toEqual(expect.arrayContaining(["METHOD:CANCEL", "STATUS:CANCELLED"]));
    const copy = lines(calendarFile({ ...event, invite: undefined }, 0));
    expect(copy).toContain("METHOD:PUBLISH");
    expect(copy.filter((line) => /^(ORGANIZER|ATTENDEE)/.test(line))).toEqual([]);
  });
});
