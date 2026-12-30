/** Calendar files, .ics (RFC 5545): one event that phones and mail programs add, move and remove. Pure. */

export type CalendarEvent = {
  /** The same for every copy of the event. */
  uid: string;
  /** A copy with a higher one replaces this. */
  sequence: number;
  startsAt: string;
  minutes: number;
  title: string;
  description: string;
  /** An address or a link. */
  location: string;
  /** A link to open the event's page. */
  url: string;
  cancelled: boolean;
  /** For an email: who invites and who is invited. Without it the file is a plain copy to save. */
  invite?: { organizer: { name: string; email: string }; attendee: string };
};

const text = (value: string) => value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n?|\n/g, "\\n");
/** A parameter can't hold a quote or a line break. */
const param = (value: string) => `"${value.replace(/["\r\n]/g, " ")}"`;
const oneLine = (value: string) => value.replace(/[\r\n]/g, "");
const stamp = (at: number) => new Date(at).toISOString().replace(/[-:]|\.\d{3}/g, "");

/** No line is longer than 75 bytes, and no letter is cut in half. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  let out = "";
  let size = 0;
  for (const letter of line) {
    const length = bytes.encode(letter).length;
    if (size + length > 75) {
      out += "\r\n ";
      size = 1;
    }
    out += letter;
    size += length;
  }
  return out;
}

export function calendarFile(event: CalendarEvent, now: number): string {
  const start = Date.parse(event.startsAt);
  const method = event.invite ? (event.cancelled ? "CANCEL" : "REQUEST") : "PUBLISH";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tallaby//Careers//EN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${oneLine(event.uid)}`,
    `SEQUENCE:${event.sequence}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start + event.minutes * 60_000)}`,
    `SUMMARY:${text(event.title)}`,
    ...(event.description ? [`DESCRIPTION:${text(event.description)}`] : []),
    ...(event.location ? [`LOCATION:${text(event.location)}`] : []),
    `URL:${oneLine(event.url)}`,
    `STATUS:${event.cancelled ? "CANCELLED" : "CONFIRMED"}`,
    ...(event.invite
      ? [
          `ORGANIZER;CN=${param(event.invite.organizer.name)}:mailto:${oneLine(event.invite.organizer.email)}`,
          // Nobody reads calendar answers: applicants answer on their own page.
          `ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:${oneLine(event.invite.attendee)}`,
        ]
      : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ].map((line) => `${fold(line)}\r\n`).join("");
}
