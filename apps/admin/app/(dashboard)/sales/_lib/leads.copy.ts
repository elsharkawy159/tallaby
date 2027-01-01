/**
 * Every English text of Admin › Sales team › Leads (ROADMAP.md F-202d, ruling S10: Admin is
 * English only). Short, plain words. No text here repeats a contact or what a cell says.
 */
import { EXPORT_MAX, IMPORT_MAX_ROWS, READ_ROWS, type ContactKind, type LeadErrorCode, type LeadField, type LeadFields, type LeadSort, type PhoneCountry, type RowOutcome, type WrongReason } from "@workspace/lib/sales/leads";
import type { FileProblem } from "../leads/_lib/read-sheet.lib";

export type LeadAnswerCode = LeadErrorCode | "failed";

const count = (value: number) => value.toLocaleString("en-US");
const leads = (value: number) => `${count(value)} lead${value === 1 ? "" : "s"}`;
const rows = (value: number) => `${count(value)} row${value === 1 ? "" : "s"}`;

/** Also an address that the store has changed since. */
const MERCHANT_EMAIL = "A store on Tallaby was opened with this email, or uses it now";

/** One message for each code the server can answer. */
export const LEAD_ERRORS: Record<LeadAnswerCode, string> = {
  not_allowed: "Your account can't do this. Ask someone with pay access.",
  not_found: "This lead no longer exists, or can't be changed. Go back to the list.",
  invalid: "Some fields need another look.",
  is_lead: "Another open lead already has this phone or email.",
  is_merchant: `${MERCHANT_EMAIL}.`,
  changed: "Someone else changed this lead while you had it open. Nothing was saved. Reload to see it, then make your change again.",
  busy: "Someone else is saving the same leads. Nothing was saved. Try again in a moment.",
  system_status: "Tallaby sets this status by itself, so it can't be changed here.",
  daily_limit: "Too many leads were added today. Try again tomorrow.",
  assignee_invalid: "This person or team can't get leads now. Choose someone who is active.",
  own_account: "You can't give leads to yourself or to your own team. Another admin can.",
  too_many: `One file holds at most ${count(EXPORT_MAX)} leads. Choose a filter first.`,
  failed: "This didn't work, and nothing was saved. Try again.",
};

export const LEAD_FIELD_LABELS: Record<keyof LeadFields, string> = {
  businessName: "Business name",
  contactName: "Contact name",
  phone: "Phone",
  email: "Email",
  industry: "Industry",
  city: "City",
  website: "Website",
  socialLinks: "Social links",
  source: "Source",
  score: "Score",
  note: "Note",
  nextFollowUp: "Next follow-up",
};

/** What is wrong with a field of the form. */
export const LEAD_PROBLEMS: Partial<Record<keyof LeadFields, string>> = {
  businessName: "Enter a business or contact name, of at most 100 characters.",
  contactName: "Use at most 100 characters.",
  phone: "Enter a full phone number. One from another country needs + and its code. A lead needs a phone or an email.",
  email: "Enter a full email address, like name@example.com.",
  city: "Use at most 60 characters.",
  website: "Enter a web address, like shop.com.",
  socialLinks: "Enter at most 5 web addresses, one on each line.",
  source: "Use at most 100 characters.",
  score: "Use a whole number from 0 to 100.",
  note: "Use at most 2,000 characters.",
  nextFollowUp: "Choose today or a later day.",
};

export const KIND_LABELS: Record<ContactKind, string> = { call: "Call", whatsapp: "WhatsApp", email: "Email", meeting: "Meeting", note: "Note" };
export const SORT_LABELS: Record<LeadSort, string> = { newest: "Newest first", follow_up: "Next follow-up", score: "Highest score", last_contacted: "Last contacted" };
export const DUE_LABELS = { today: "Today", overdue: "Overdue" } as const;

export const COUNTRY_LABELS: Record<PhoneCountry, string> = {
  20: "Egypt (+20)", 966: "Saudi Arabia (+966)", 971: "United Arab Emirates (+971)", 965: "Kuwait (+965)", 974: "Qatar (+974)", 973: "Bahrain (+973)", 968: "Oman (+968)", 962: "Jordan (+962)", 964: "Iraq (+964)",
  961: "Lebanon (+961)", 970: "Palestine (+970)", 963: "Syria (+963)", 967: "Yemen (+967)", 218: "Libya (+218)", 249: "Sudan (+249)", 216: "Tunisia (+216)", 213: "Algeria (+213)", 212: "Morocco (+212)", 90: "Turkey (+90)",
  44: "United Kingdom (+44)", 49: "Germany (+49)", 33: "France (+33)", 39: "Italy (+39)", 34: "Spain (+34)", 31: "Netherlands (+31)", 1: "United States and Canada (+1)", 61: "Australia (+61)",
};

export const RESULT_LABELS: Record<RowOutcome, string> = {
  new: "New",
  duplicate_in_file: "Twice in the file",
  is_lead: "Already a lead",
  is_merchant: "Already a merchant",
  wrong: "Needs a correction",
};
const WRONG: Record<WrongReason, string> = { missing: "is missing", unreadable: "can't be read", too_long: "is too long" };

export const FILE_PROBLEMS: Record<FileProblem | "too_many", string> = {
  too_big: "This file is over 5 MB. Split it into smaller files.",
  unsupported: "Choose an Excel (.xlsx, .xls) or CSV file.",
  not_its_name: "This file isn't what its name says, or it has a password. Open it in Excel, save it as .xlsx, and choose it again.",
  unreadable: "This file can't be opened. Open it in Excel, save it as .xlsx, and choose it again.",
  empty: "This file is empty.",
  too_many: `This sheet has more than ${count(IMPORT_MAX_ROWS)} leads. Split it into smaller files.`,
};

export const LEADS_COPY = {
  intro: "Shops that may join Tallaby, and who talks to them.",
  importButton: "Import leads",
  none: "—",

  list: {
    search: "Name, phone or email",
    searching: "Searching…",
    searchFailed: "The search didn't work. Try again.",
    allStatuses: "All statuses",
    everybody: "Everybody",
    nobody: "Nobody",
    /** The filter also finds those a team still has to give out. */
    noPerson: "Nobody, or a team",
    allIndustries: "All industries",
    anyDay: "Any follow-up",
    filters: { status: "Status", ownerId: "Assigned to", industry: "Industry", due: "Follow-up", sort: "Order" },
    city: (name: string) => `City: ${name}`,
    columns: { lead: "Lead", contact: "Contact", about: "Industry and city", status: "Status", owner: "Assigned to", followUp: "Follow-up", added: "Added" },
    total: leads,
    empty: "No leads yet",
    emptyHint: "Import an Excel or CSV file to start.",
    noMatch: "No leads match",
    noMatchHint: "Try other words, or clear the filters.",
    team: (name: string) => `${name}'s team`,
    forgotten: "Deleted account",
    whatsapp: "Open WhatsApp",
    pick: (name: string) => `Choose ${name}`,
    pickAll: "Choose this page",
    unpick: "Choose none",
    picked: (value: number) => `${leads(value)} chosen`,
    assign: "Assign",
    export: "Export",
    exported: (value: number) => `${leads(value)} exported.`,
    exportNone: "There are no leads to export.",
    exportTitle: (value: number) => `Export ${leads(value)}?`,
    exportText: "The file holds names, phones and emails, so keep it private. We record who exported it, how many leads and which filters.",
  },

  assign: {
    title: (value: number) => `Assign ${leads(value)}`,
    text: "The new person sees the lead and its history. The one before doesn't any more.",
    label: "Who gets them",
    kinds: { nobody: "Nobody yet", person: "One person", team: "A team", evenly: "Several people, shared evenly" },
    hints: {
      nobody: "Only admins see them, until you assign them.",
      person: "",
      team: "The manager gives them out.",
      evenly: "Nobody gets more than one lead above the others.",
    },
    person: "Person",
    team: "Team of",
    choosePerson: "Choose a person",
    chooseTeam: "Choose a manager",
    chooseSome: "Choose at least one person.",
    noPeople: "Nobody is active in the sales team yet. Import them for nobody, and assign them later.",
    confirm: "Assign",
    done: ({ moved, skipped }: { moved: number; skipped: number }) => `${leads(moved)} assigned.${skipped ? ` ${count(skipped)} stayed as ${skipped === 1 ? "it was" : "they were"}.` : ""}`,
    notActive: (names: string[]) => `These people can't get leads now: ${names.join(", ")}. Choose again.`,
    /** Somebody in the list who isn't there any more. */
    someone: "someone who left",
  },

  lead: {
    noName: "No name",
    added: (when: string) => `Added ${when}`,
    statusTitle: "Status and owner",
    status: "Status",
    statusSaved: "Status saved.",
    statusChanged: "Someone else changed this status first. You see what is saved now.",
    systemStatus: "Tallaby sets this status by itself.",
    owner: "Assigned to",
    change: "Change",
    merchant: "Their store",
    openMerchant: "Open the merchant",
    another: "Signed up another way",
    phoneOfMerchant: "A merchant on Tallaby has this phone too. Perhaps they already have a store.",
    forgotten: "This merchant deleted their account. Only dates and statuses are left, and nothing can be changed.",
    details: "Details",
    save: "Save",
    saving: "Saving…",
    undo: "Undo my changes",
    saved: "Saved.",
    socialHint: "One on each line.",
    phoneHint: "With + and the code if it isn't Egyptian.",
    scoreHint: "0 to 100.",
    openOther: "Open that lead",
    reload: "Reload",
    newer: "Someone else changed this lead. What you typed is still here, but it can't be saved. Reload shows their version and drops yours.",
    lastContacted: "Last contacted",
    history: "History",
    historyEmpty: "Nothing has happened yet.",
    historyMore: (value: number) => `The newest ${count(value)} are shown.`,
    system: "Tallaby",
    employee: "An employee",
    anAdmin: "An admin",
    statusMoved: (from: string, to: string) => `Status: ${from} → ${to}`,
    assigned: (from: string, to: string) => `Assigned to: ${from} → ${to}`,
    edited: (fields: string[]) => `Changed: ${fields.join(", ")}`,
    automatic: "Automatic",
  },

  import: {
    title: "Import leads",
    intro: "From an Excel or CSV file.",
    rule: "Only import contacts the business made public or gave to us.",
    steps: ["File", "Columns", "Check", "Import", "Done"],
    stepOf: (step: number, name: string) => `Step ${step} of 5: ${name}`,
    backStep: "Back",
    another: "Choose another file",

    file: {
      title: "Choose a file",
      hint: `Excel or CSV, up to ${count(IMPORT_MAX_ROWS)} leads and 5 MB. Nothing is saved until you start the import.`,
      button: "Choose a file",
      reading: "Reading the file…",
      drop: "Or drop it here.",
    },
    columns: {
      title: "Match the columns",
      hint: "Choose what each column of your file means. We filled in what we recognised.",
      sheet: "Sheet",
      header: "Column names are in",
      headerRow: (row: number, cells: string) => `Row ${row}: ${cells}`,
      noHeader: "There are no column names",
      column: (at: number) => `Column ${at}`,
      skip: "Not in the file",
      example: (text: string) => `For example: ${text}`,
      country: "Phones without a country code are from",
      countryHint: "Phones with + or 00 keep their own country.",
      need: "Choose a column for a name, and one for the phone or the email.",
      twice: "Two fields use the same column. Choose another for one of them.",
      hidden: (value: number) => `${rows(value)} ${value === 1 ? "is" : "are"} hidden or filtered out in Excel, and ${value === 1 ? "comes" : "come"} in too. To leave ${value === 1 ? "it" : "them"} out, delete ${value === 1 ? "it" : "them"} from the file first.`,
      cut: `This sheet has more rows than an import takes: nothing below row ${count(READ_ROWS)} is read. If there are leads below it, move them to another file.`,
      next: (value: number) => `Check ${rows(value)}`,
    },
    check: {
      running: (done: number, total: number) => `Checking ${count(done)} of ${count(total)} rows…`,
      failed: "The check stopped. Nothing was saved.",
      again: "Try again",
      title: "What we found",
      hint: "Only the new ones come in. Leads that exist are never changed.",
      phoneOfMerchant: (value: number) => `${count(value)} of the new ones ${value === 1 ? "has" : "have"} the phone of a merchant on Tallaby, and still ${value === 1 ? "comes" : "come"} in, with a note on the lead's page.`,
      left: (value: number) => `${rows(value)} ${value === 1 ? "has" : "have"} something we can't read, like a website or a score. ${value === 1 ? "It comes" : "They come"} in without it.`,
      unreadTitle: "Phones and emails we can't read",
      unreadHint: "Correct them in your file and import it again: leads that are already in are skipped. Excel may have cut the digits of a long number, and short business lines, like 16789, can't be saved as a phone.",
      firstRows: (shown: number, total: number) => (shown < total ? `First ${shown} of ${count(total)}` : rows(total)),
      row: "Row",
      value: "In your file",
      reason: "Why",
      download: "Download the refused rows",
      downloadHint: "Your own columns, with the reason beside them.",
      next: "Continue",
      nothing: "There is nothing new to import.",
    },
    run: {
      title: "Import and assign",
      hint: "You can change who has a lead later.",
      start: (value: number) => `Import ${leads(value)}`,
      safe: "You can stop or close this page at any time. What is already in stays, and you can import the same file again: nothing comes in twice.",
      running: (done: number, total: number) => `${count(done)} of ${count(total)} rows sent`,
      saved: (value: number) => `${leads(value)} ${value === 1 ? "is" : "are"} in.`,
      stop: "Stop",
      stopping: "Stopping…",
      stopped: "Stopped. What is in stays.",
      failed: "The import stopped, because a part of it didn't reach us. What is in stays. Continue from there.",
      resume: "Continue",
      keepOpen: "Keep this page open.",
    },
    done: {
      title: (value: number) => (value === 0 ? "No new leads came in" : `${leads(value)} came in`),
      toLeads: "See the leads",
      again: "Import another file",
    },
    earlier: {
      title: "Latest imports",
      finished: "Finished",
      unfinished: "Not finished",
      unfinishedHint: "What is in stays. To bring in the rest, import the same file again.",
      line: (name: string, when: string) => `${name}, ${when}`,
      counts: (added: number, sent: number, total: number) => `${leads(added)} in. ${count(sent)} of ${count(total)} rows sent.`,
      someone: "A deleted account",
    },
  },
} as const;

/** Why a row didn't come in, for the page and the file with the refused rows. */
export function reasonOf({ result, sameAs, wrong }: { result: RowOutcome; sameAs?: number; wrong?: { field: LeadField; reason: WrongReason }[] }): string {
  if (result === "duplicate_in_file") return sameAs ? `Same phone or email as row ${sameAs}` : "Same phone or email as another row";
  if (result === "is_lead") return "An open lead has this phone or email";
  if (result === "is_merchant") return MERCHANT_EMAIL;
  if (result === "new") return "";
  return (wrong ?? [])
    .map(({ field, reason }) => {
      if (field === "phone" && reason === "missing") return "No phone or email";
      if (field === "businessName" && reason === "missing") return "No name";
      return `${LEAD_FIELD_LABELS[field]} ${WRONG[reason]}`;
    })
    .join(". ");
}
