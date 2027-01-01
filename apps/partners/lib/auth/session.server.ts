import { cache } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getPartner, type Partner } from "@workspace/lib/partners/server";
import { can, type SalesCapability } from "@workspace/lib/sales";
import { getTeamMember, type TeamMember } from "@workspace/lib/sales/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/supabase/server";
import { elsewhere, NOT_FOUND, partnerSide, type Page, type PartnerSide } from "./session.lib";
import { AuthUnreachable, isOutage, saysNothing } from "./unreachable.lib";

type Auth = Awaited<ReturnType<typeof createClient>>["auth"];
type Answer = { userId: string | null | undefined; error: { status?: number } | null };

/** Null when the session is over; throws `AuthUnreachable` when Supabase couldn't say. */
async function ask(question: (auth: Auth) => Promise<Answer>): Promise<string | null> {
  // The token's expiry is checked against the clock, so never while prerendering.
  await io();
  const { auth } = await createClient();
  const { userId, error } = await question(auth).catch((thrown: unknown): Answer => {
    if (isOutage(thrown)) throw new AuthUnreachable();
    return { userId: null, error: null };
  });
  if (saysNothing(error)) throw new AuthUnreachable();
  return (!error && userId) || null;
}

/** Who is signed in, once per request, from the verified token. */
export const sessionUserId = cache(() =>
  ask(async (auth) => {
    const { data, error } = await auth.getClaims();
    return { userId: data?.claims?.sub, error };
  }),
);

/** The same, but asks Supabase: a session that was signed out elsewhere no longer counts. */
export const freshUserId = cache(() =>
  ask(async (auth) => {
    const { data, error } = await auth.getUser();
    return { userId: data.user?.id, error };
  }),
);

const ownPartner = cache((id: string) => getPartner(id));

/** The employee behind a login, once per request, or null. Only signing in with an invitation links a record (`linkEmployee`), never a page. */
const ownMember = cache((id: string) => getTeamMember(id));

/** Shows the page or leaves it, as `elsewhere` decides. A partner on their own pages costs no question about the team. */
async function visit(page: Page, userId: string | null) {
  const partner = userId ? await ownPartner(userId) : null;
  const own = page === "partner" || page === "join";
  const settled = !userId || (own && elsewhere("partner", { signedIn: true, partner, member: null }) === null);
  const member = settled ? null : await ownMember(userId);
  const to = elsewhere(page, { signedIn: userId !== null, partner, member });
  if (to === NOT_FOUND) notFound();
  if (to || !userId) return redirect({ href: to ?? "/login", locale: await getLocale() });
  return { userId, partner, member };
}

async function requireFor(userId: string | null): Promise<Partner> {
  const { partner } = await visit("partner", userId);
  return partner!;
}

/** Every dashboard page starts here. */
export const requirePartner = async (): Promise<Partner> => requireFor(await sessionUserId());

/** For the pages that change money or the ID. */
export const requireFreshPartner = async (): Promise<Partner> => requireFor(await freshUserId());

/** For /join: someone signed in who isn't a partner yet, or whose account is closed. */
export async function requireJoining(): Promise<{ userId: string; partner: Partner | null }> {
  const { userId, partner } = await visit("join", await sessionUserId());
  return { userId, partner };
}

/** Every employee page except /team starts here. It asks Supabase, so a session that was ended stops at once. `capability` is what the page is for: somebody whose role hasn't got it goes to /team. */
export async function requireMember(capability?: SalesCapability): Promise<TeamMember> {
  const member = (await visit("team", await freshUserId())).member!;
  if (capability && !can(member.role, capability)) return redirect({ href: "/team", locale: await getLocale() });
  return member;
}

/** The same with the login behind the record: the functions of leads ask for it. */
export async function requireTeamLogin(capability: SalesCapability): Promise<{ member: TeamMember; userId: string }> {
  const member = await requireMember(capability);
  // Asked once per request, and there: nobody without a session gets past the line above.
  return { member, userId: (await freshUserId())! };
}

/** For a manager's pages. Unlike `requireMember`, somebody of the team without the capability isn't sent to /team: for them too the address doesn't exist. */
export async function requireTeamReader(capability: SalesCapability): Promise<{ member: TeamMember; userId: string }> {
  const member = await requireMember();
  if (!can(member.role, capability)) notFound();
  return { member, userId: (await freshUserId())! };
}

/** For /team and the frame around it, which also open for somebody paused or who left: the page says so. `partner` leads to their partner account when they have one. */
export async function requireTeamHome(): Promise<{ member: TeamMember; partner: PartnerSide | null }> {
  const { member, partner } = await visit("team_home", await freshUserId());
  return { member: member!, partner: partnerSide(partner) };
}
