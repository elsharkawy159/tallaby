/** What the page of an invite knows (ROADMAP.md F-202d). Safe on the client: no token, no id of the invite. */
export type InviteMode =
  /** Nobody has the address, or somebody typed it and never confirmed it. They choose a password. */
  | { kind: "new" }
  /** It has a login: a shopper, or somebody who stopped half-way. */
  | { kind: "sign_in"; password: boolean; google: boolean }
  /** They are signed in with it here. */
  | { kind: "signed_in" }
  /** Somebody else is signed in here. `email`: of that session. */
  | { kind: "other"; email: string | null }
  /** Nobody can open a store with this login by a link. */
  | { kind: "contact" };

export type InviteView =
  | { state: "open"; from: { kind: "partner" | "employee"; name: string | null }; email: string; mode: InviteMode }
  /** `invalid`: one word for every link that doesn't work. */
  | { state: "invalid" | "busy" | "failed" };

export type InviteError =
  | "invalid"
  | "busy"
  | "failed"
  | "other"
  | "contact"
  | "wrongPassword"
  | "passwordRules"
  | "weakPassword"
  | "phoneInvalid"
  | "invalidSubdomain"
  | "subdomainTaken";

export type InviteInput = {
  password: string;
  subdomain: string;
  phone: string;
  /** The partner who invited them may see their phone number. */
  contact?: boolean;
};
export type InviteAnswer =
  /** `signup`: the account is new, for the dashboard's welcome. */
  | { status: "done"; subdomain: string; signup?: "email" | "google" }
  /** `mode`: how the page goes on from here. */
  | { status: "error"; error: InviteError; mode?: InviteMode };
/** The smaller steps: null when it worked. */
export type InviteStep = { error: InviteError | null };
