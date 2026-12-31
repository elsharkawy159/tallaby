/**
 * Resend provider client for transactional email.
 *
 * Named after the provider on purpose: marketing mail may go through a
 * different provider (e.g. Sender) later, and each provider gets its own
 * module rather than one generic "sender".
 */
import { render } from "@react-email/render";
import { Resend } from "resend";
import type { ReactElement } from "react";
import type { EmailSendDecision } from "@workspace/lib/emails/policy";

const DEFAULT_FROM_NAME = "Tallaby";
const DEFAULT_FROM_ADDRESS = "info@tallaby.com";

/** Verified sender used for order/transactional mail on the orders stream. */
export const ORDERS_FROM_ADDRESS =
  process.env.EMAIL_FROM_ORDERS || "orders@tallaby.com";

/** Who an email is from when nothing else is asked. */
export const defaultSender = () => ({ name: process.env.EMAIL_FROM_NAME || DEFAULT_FROM_NAME, email: process.env.EMAIL_FROM || DEFAULT_FROM_ADDRESS });

function buildFrom(address?: string, name?: string): string {
  const sender = defaultSender();
  return `${name || sender.name} <${address || sender.email}>`;
}

/** A small file made here, such as a calendar invitation. */
export interface EmailAttachment {
  filename: string;
  content: string;
  contentType: string;
}

/** The provider's own words may repeat the reader's address, and they end up in our logs. */
export const withoutAddresses = (text: string) => text.replace(/[^\s<>"'`(),;:]+@[^\s<>"'`(),;:]+/g, "<address>");

/** Nothing went out, for certain: the provider refused it, or it was never asked. Any other error may hide an email that did. */
export class EmailNotSent extends Error {}

/**
 * Whose Resend key sends it. A bounce or a complaint stops every other email of the same Resend
 * team to that person, so invites, which nobody asked for, have a key of their own (F-202d).
 */
const API_KEYS = { main: "RESEND_API_KEY", invites: "INVITE_RESEND_API_KEY" } as const;
export type EmailAccount = keyof typeof API_KEYS;

/** Who invites come from. Null: their settings are missing, so no invite may be sent. Never the other emails' key instead. */
export const invitesSender = () => (process.env.INVITE_RESEND_API_KEY && process.env.INVITE_EMAIL_FROM) || null;

function getResendClient(account: EmailAccount) {
  const apiKey = process.env[API_KEYS[account]];
  if (!apiKey) {
    throw new EmailNotSent(
      `${API_KEYS[account]} environment variable is not set. Please configure it in your environment.`
    );
  }
  return new Resend(apiKey);
}

export interface SendEmailParams {
  /**
   * The answer from `decideEmail` (ROADMAP.md F-63). Required, so a new call
   * site can't compile without asking whether this email may go out.
   */
  decision: EmailSendDecision;
  to: string;
  subject: string;
  content: ReactElement;
  /** Overrides the default sender address (must be on a verified domain). */
  from?: string;
  fromName?: string;
  replyTo?: string;
  /**
   * Forwarded to Resend as `Idempotency-Key`. A retry with the same key
   * returns the original send instead of delivering a second copy.
   */
  idempotencyKey?: string;
  /** Extra headers, e.g. `List-Unsubscribe` / `List-Unsubscribe-Post` (RFC 8058). */
  headers?: Record<string, string>;
  attachments?: EmailAttachment[];
  /** Resend repeats them in its events. Letters, digits, `_` and `-` only. */
  tags?: { name: string; value: string }[];
  /** `main` when it isn't said. */
  account?: EmailAccount;
}

export interface SendEmailResult {
  /** Resend's email id — correlates this send with its webhook events. */
  id: string | null;
}

export async function sendEmail({
  to,
  subject,
  content,
  from,
  fromName,
  replyTo,
  idempotencyKey,
  headers,
  attachments,
  tags,
  account = "main",
}: SendEmailParams): Promise<SendEmailResult> {
  const resend = getResendClient(account);
  const html = await render(content);
  const text = await render(content, { plainText: true });

  const { data, error } = await resend.emails.send(
    {
      from: buildFrom(from, fromName),
      to,
      subject,
      html,
      text,
      ...(replyTo ? { replyTo } : {}),
      ...(headers && Object.keys(headers).length ? { headers } : {}),
      ...(tags?.length ? { tags } : {}),
      ...(attachments?.length ? { attachments: attachments.map(({ content: file, ...attachment }) => ({ ...attachment, content: Buffer.from(file, "utf8") })) } : {}),
    },
    idempotencyKey ? { idempotencyKey } : undefined
  );

  // This key already sent, with other content (e.g. a price formatted anew): the first copy is the one that counts.
  if (error?.name === "invalid_idempotent_request") return { id: null };
  if (error) {
    const status = error.statusCode ?? 0;
    // 409: another request with this key is still open.
    const refused = status >= 400 && status < 500 && status !== 409;
    throw new (refused ? EmailNotSent : Error)(`Resend send failed: ${error.name}: ${withoutAddresses(error.message)}`);
  }

  return { id: data?.id ?? null };
}
