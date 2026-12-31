"use server";

import { revalidatePath } from "next/cache";
import { logServerError } from "@workspace/db/log";
import {
  applyTemplate,
  bringBackMember,
  correctLastDay,
  createMember,
  hasGrant,
  ifUnchanged,
  inviteMemberAgain,
  savePerson,
  saveTemplate,
  sendTeamInvitation,
  setMemberStatus,
  undone,
  updateMember,
  type CreateMemberInput,
  type CreditChange,
  type Result,
  type SalesPermission,
  type SavePersonInput,
  type TemplateInput,
} from "@workspace/lib/sales/server";
import {
  applyTemplateWithPay,
  createMemberWithPay,
  grantAccess,
  revokeAccess,
  savePersonWithPay,
  saveTemplateWithPay,
  setPersonPay,
  type TemplateEffectWithPay,
} from "@workspace/lib/sales/private";
import type { TemplateEffect } from "@workspace/lib/sales/server";
import { db } from "@workspace/db";
import { adminActorId } from "../_lib/saas-admin.server";
import type { SalesAnswerCode } from "./_lib/sales.copy";

/**
 * Admin › Sales team actions (F-202d). Each needs `canManageUsers` here and the team's own
 * access in the lib, checked again inside the transaction, where it is audited too. With
 * `pay` in the input the function with pay runs, which refuses who may not see it; an
 * answer speaks of pay only then.
 */

export type SalesAnswer<T = object> = ({ ok: true } & T) | { ok: false; error: SalesAnswerCode; fields?: string[] };

async function act<T extends object>(label: string, call: (actorId: string) => Promise<Result<T>>, { writes = true }: { writes?: boolean } = {}): Promise<SalesAnswer<T>> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return { ok: false, error: "not_allowed" };
  try {
    const result = await call(actorId);
    if (result.ok && writes) revalidatePath("/sales", "layout");
    return result;
  } catch (error) {
    logServerError("admin", `sales ${label} failed`, {}, error);
    return { ok: false, error: "failed" };
  }
}

type PayGiven = { salary: number | null; notes: string | null; reason: string | null };

export async function addPersonAction(input: {
  person: Omit<CreateMemberInput, "plan">;
  plan: CreateMemberInput["plan"];
  pay?: PayGiven;
}): Promise<SalesAnswer<{ memberId: string }>> {
  return act("add person", async (actorId) => {
    const member = { ...input.person, plan: input.plan };
    const result = input.pay
      ? await createMemberWithPay(actorId, member, { salary: input.pay.salary, notes: input.pay.notes })
      : await createMember(actorId, member);
    return result.ok ? { ok: true, memberId: result.memberId } : result;
  });
}

type SavedPerson = { plan: { month: string; laterMonths: string[] } | null; salaryMonths?: string[] };

/** `pay` comes with a plan: a salary always counts from a month. */
export async function savePersonAction(input: SavePersonInput & { pay?: PayGiven & { revision: string } }): Promise<SalesAnswer<SavedPerson>> {
  return act<SavedPerson>("save person", async (actorId) => {
    const { pay, plan, ...rest } = input;
    if (!pay) return savePerson(actorId, { ...rest, plan });
    if (!plan) return { ok: false, error: "invalid", fields: ["plan"] };
    const { revision: payRevision, salary, notes, reason } = pay;
    const result = await savePersonWithPay(actorId, { ...rest, payRevision, plan: { ...plan, salary, notes, reason } });
    if (!result.ok) return result;
    const { month, laterMonths, salaryMonths } = result;
    return { ok: true, plan: { month, laterMonths }, salaryMonths };
  });
}

export type PersonStep =
  | { step: "pause" | "resume" | "invite" }
  | { step: "end"; endedOn?: string }
  | { step: "correct"; endedOn?: string; neverStarted?: true; reason: string }
  | { step: "back"; joinedOn: string };

export async function personStepAction(input: { memberId: string; revision: string } & PersonStep): Promise<SalesAnswer> {
  return act<object>("person step", async (actorId) => {
    const { memberId, revision } = input;
    const result = await ifUnchanged<object>(actorId, { memberId, revision }, async (tx) => {
      switch (input.step) {
        case "pause":
          return setMemberStatus(actorId, { memberId, status: "paused" }, tx);
        case "resume":
          return setMemberStatus(actorId, { memberId, status: "active" }, tx);
        case "end":
          return setMemberStatus(actorId, { memberId, status: "ended", endedOn: input.endedOn }, tx);
        case "correct":
          return correctLastDay(actorId, { memberId, endedOn: input.endedOn, neverStarted: input.neverStarted, reason: input.reason }, tx);
        case "back":
          return bringBackMember(actorId, { memberId, joinedOn: input.joinedOn }, tx);
        case "invite":
          return inviteMemberAgain(actorId, { memberId }, tx);
        default:
          return { ok: false, error: "invalid" };
      }
    });
    return result.ok ? { ok: true } : result;
  });
}

/** Emails somebody who hasn't signed in yet how to. The email's link never comes back here. */
export async function sendInvitationAction(input: { memberId: string; revision: string }): Promise<SalesAnswer> {
  return act<object>("send invitation", (actorId) => sendTeamInvitation(actorId, { memberId: input.memberId, revision: input.revision }));
}

/** A change of somebody's working days, before it is saved. */
export type DaysChange =
  | { step: "end"; endedOn?: string }
  | { step: "correct"; endedOn?: string; neverStarted?: true }
  | { step: "back"; joinedOn: string }
  | { step: "joined"; joinedOn: string };

/** What the change does to the person's credits: runs the change itself and undoes it. */
export async function previewDaysAction(input: { memberId: string; revision: string } & DaysChange): Promise<SalesAnswer<CreditChange>> {
  const { memberId, revision } = input;
  return act<CreditChange>(
    "preview days",
    async (actorId) => {
      const result = await undone(db, (undo) =>
        ifUnchanged<{ credits?: CreditChange }>(actorId, { memberId, revision }, async (tx) => {
          switch (input.step) {
            case "end":
              return setMemberStatus(actorId, { memberId, status: "ended", endedOn: input.endedOn }, tx);
            case "correct":
              return correctLastDay(actorId, { memberId, endedOn: input.endedOn, neverStarted: input.neverStarted, reason: "Preview" }, tx);
            case "back":
              return bringBackMember(actorId, { memberId, joinedOn: input.joinedOn }, tx);
            case "joined":
              return updateMember(actorId, { memberId, joinedOn: input.joinedOn }, tx);
            default:
              return { ok: false, error: "invalid" };
          }
        }, undo),
      );
      return result.ok ? { ok: true, removed: result.credits?.removed ?? 0, added: result.credits?.added ?? 0 } : result;
    },
    { writes: false },
  );
}

/** The salary of a plan already saved, above all of a past month that never had one. */
export async function fillSalaryAction(input: {
  memberId: string;
  payRevision: string;
  month: string;
  salary: number | null;
  reason: string | null;
}): Promise<SalesAnswer<{ salaryMonths: string[] }>> {
  return act("fill salary", (actorId) => setPersonPay(actorId, input));
}

export async function saveTemplateAction(input: TemplateInput & { pay?: { salary: number | null; revision?: string } }): Promise<SalesAnswer<{ templateId: string }>> {
  return act("save template", (actorId) => {
    const { pay, ...template } = input;
    return pay ? saveTemplateWithPay(actorId, template, pay) : saveTemplate(actorId, template);
  });
}

/** One person in a preview: the salary fields are there only for who may see pay. */
export type AppliedPerson = TemplateEffect | TemplateEffectWithPay;
type ApplyInput = { templateId: string; memberIds: string[]; month: string };

async function runTemplate(actorId: string, input: ApplyInput, options: { preview?: boolean; revision?: string }): Promise<Result<{ people: AppliedPerson[]; revision: string }>> {
  const apply = (await hasGrant(db, actorId, "sales.compensation")) ? applyTemplateWithPay : applyTemplate;
  return apply(actorId, input.templateId, input.memberIds, input.month, options);
}

export async function previewTemplateAction(input: ApplyInput): Promise<SalesAnswer<{ people: AppliedPerson[]; revision: string }>> {
  return act("preview template", (actorId) => runTemplate(actorId, input, { preview: true }), { writes: false });
}

/** `revision` is the preview's: what is saved is what was shown. */
export async function applyTemplateAction(input: ApplyInput & { revision: string }): Promise<SalesAnswer<{ people: AppliedPerson[] }>> {
  return act<{ people: AppliedPerson[] }>("apply template", async (actorId) => {
    const result = await runTemplate(actorId, input, { revision: input.revision });
    return result.ok ? { ok: true, people: result.people } : result;
  });
}

export async function giveAccessAction(input: { userId: string; permission: SalesPermission }): Promise<SalesAnswer> {
  return act<object>("give access", (actorId) => grantAccess(actorId, input.userId, input.permission));
}

export async function removeAccessAction(input: { userId: string; permission: SalesPermission }): Promise<SalesAnswer> {
  return act<object>("remove access", (actorId) => revokeAccess(actorId, input.userId, input.permission));
}
