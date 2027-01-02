/**
 * Chat, files and the bell on talent.tallaby.com (ROADMAP.md F-189e, 0230).
 * Pure: limits, input rules and types. Safe on the client.
 */
import { z } from "zod";
import { isUuid, talentFields } from "./freelancers.lib";
import { checkTalentText } from "./text-check.lib";

/* ── Files ─────────────────────────────────────────────────────────────── */

export const TALENT_FILE_BUCKET = "talent-files";
/** Same as the bucket and the 0230 CHECK constraints. */
export const TALENT_FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export type TalentFileType = (typeof TALENT_FILE_TYPES)[number];
export const TALENT_FILE_MAX_BYTES = 10 * 1024 * 1024;
/** In one message, job or proposal. */
export const TALENT_MAX_FILES = 5;
const FILE_NAME_MAX = 120;
const EXTENSIONS: Record<TalentFileType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

/** What a page may know about a file. `/api/files/<id>` checks the person again and opens it. */
export type TalentFile = { id: string; name: string; type: TalentFileType; size: number };

const isFileType = (type: string): type is TalentFileType => (TALENT_FILE_TYPES as readonly string[]).includes(type);
export const isTalentImage = ({ type }: Pick<TalentFile, "type">) => type !== "application/pdf";
export const talentFileUrl = (id: string) => `/api/files/${id}`;

export function talentFileProblem({ type, size }: { type: string; size: number }): "type" | "size" | null {
  if (!isFileType(type)) return "type";
  return Number.isInteger(size) && size > 0 && size <= TALENT_FILE_MAX_BYTES ? null : "size";
}

export const talentFilePath = (ownerId: string, id: string, type: TalentFileType) => `${ownerId}/${id}.${EXTENSIONS[type]}`;

/**
 * The name the other person sees, with the ending of what the file really is.
 * One with contact details or a bad word becomes "file": the file itself is
 * fine, so there is nothing to refuse.
 */
export function talentFileName(typed: string, type: TalentFileType, extraWords: readonly string[] = []): string {
  const ending = `.${EXTENSIONS[type]}`;
  const name = typed
    // eslint-disable-next-line no-control-regex -- control characters and what a path or a header can't hold
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\.[a-z0-9]{1,5}$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, FILE_NAME_MAX - ending.length)
    .trim();
  // "my_number_01012345678" is read with its underscores as spaces too.
  const hidden = checkTalentText(name, extraWords) ?? checkTalentText(name.replace(/[_-]+/g, " "), extraWords);
  return `${name && !hidden ? name : "file"}${ending}`;
}

/** The first bytes say what a file is, whatever its name or the browser says. */
export function talentFileTypeOf(head: Uint8Array): TalentFileType | null {
  const starts = (bytes: number[], at = 0) => bytes.every((byte, i) => head[at + i] === byte);
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

export const talentFileIds = z.array(z.string().refine(isUuid)).max(TALENT_MAX_FILES).transform((ids) => [...new Set(ids)]);

/* ── Chat ──────────────────────────────────────────────────────────────── */

export const CHAT_MESSAGE_MAX = 3000;
export const CHAT_PAGE_SIZE = 40;
/** Conversations one person may start in 24 hours. Answers aren't counted. */
export const CHAT_MAX_NEW_PER_DAY = 20;
/** A number split over messages is found when they are this close. */
export const CHAT_SPLIT_MINUTES = 10;
export const CHAT_REPORT_MIN = 3;
export const CHAT_REPORT_MAX = 500;

/** What a conversation can start from. */
export const CHAT_ABOUT = ["freelancer", "service", "job", "proposal"] as const;
export type ChatAboutKind = (typeof CHAT_ABOUT)[number];
export type ChatAbout = { kind: ChatAboutKind; id: string };
export const isChatAbout = (kind: string): kind is ChatAboutKind => (CHAT_ABOUT as readonly string[]).includes(kind);

const uuid = z.string().refine(isUuid);
export const talentMessageSchema = z
  .object({
    /** Made by the page: a retry of the same message sends it once. */
    id: uuid,
    /** An existing conversation, or what a new one starts from. */
    conversationId: uuid.nullable(),
    about: z.object({ kind: z.enum(CHAT_ABOUT), id: uuid }).nullable(),
    body: talentFields.text(0, CHAT_MESSAGE_MAX),
    fileIds: talentFileIds,
  })
  .refine(({ body, fileIds }) => body !== "" || fileIds.length > 0, { path: ["body"] })
  .refine(({ conversationId, about }) => conversationId !== null || about !== null, { path: ["conversationId"] });
export type TalentMessageInput = z.input<typeof talentMessageSchema>;

export const chatReportSchema = talentFields.text(CHAT_REPORT_MIN, CHAT_REPORT_MAX);

/* ── The bell ──────────────────────────────────────────────────────────── */

export const TALENT_BELLS = ["proposal_received", "proposal_accepted", "proposal_rejected", "job_invitation", "job_allowed", "proposal_allowed", "text_refused", "job_removed", "request_received", "request_declined", "quote_received", "quote_accepted", "quote_declined", "project_started", "project_delivered", "project_revision", "project_completed", "project_cancelled", "review_received", "review_answered", "identity_verified", "identity_rejected"] as const;
export type TalentBell = (typeof TALENT_BELLS)[number];
/** `title` is the job's, service's or project's (of a refused ID, the reason), `name` the other person's, `ref` what `talentBellHref` opens. */
export type TalentBellData = { title: string; name?: string; ref?: string };

/** The page a bell opens. */
export function talentBellHref(type: TalentBell, ref: string | undefined): string {
  switch (type) {
    case "proposal_received":
    case "job_allowed":
    case "job_removed":
      return ref ? `/dashboard/jobs/${ref}` : "/dashboard/jobs";
    case "text_refused":
      // A job's id. A refused proposal has none and is under "My proposals".
      return ref ? `/dashboard/jobs/${ref}/edit` : "/dashboard/proposals";
    case "job_invitation":
      return ref ? `/jobs/${ref}` : "/jobs";
    case "request_received":
    case "request_declined":
    case "quote_received":
    case "quote_declined":
      return ref ? `/dashboard/messages/${ref}` : "/dashboard/messages";
    case "quote_accepted":
    case "project_started":
    case "project_delivered":
    case "project_revision":
    case "project_completed":
    case "project_cancelled":
    case "review_received":
    case "review_answered":
      return ref ? `/dashboard/projects/${ref}` : "/dashboard/projects";
    case "proposal_accepted":
      return ref ? `/dashboard/projects/${ref}` : "/dashboard/proposals";
    case "identity_verified":
    case "identity_rejected":
      return "/dashboard/settings";
    default:
      return "/dashboard/proposals";
  }
}
