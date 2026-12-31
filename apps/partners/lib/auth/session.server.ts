import { cache } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getPartner, type Partner } from "@workspace/lib/partners/server";
import { can, type SalesCapability } from "@workspace/lib/sales";
import { getTeamMember, type TeamMember } from "@workspace/lib/sales/server";
import { isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/supabase/server";
import { linkEmployee } from "./link-employee.server";
import { elsewhere, NOT_FOUND, type Page } from "./session.lib";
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

/** The employee behind a login, once per request, or null. For the menu and the note of a partner who works here too. */
export const ownMember = cache((id: string) => getTeamMember(id));

/**
 * The same, for a page that is about to turn somebody away: they may have signed in elsewhere
 * on Tallaby, or before their record was made, so it is linked now. While the switch is off
 * nothing more is asked.
 */
const findMember = cache(async (id: string): Promise<TeamMember | null> => {
  const member = await ownMember(id);
  if (member || !(await isSwitchOnForRender("sales_team_open"))) return member;
  const { auth } = await createClient();
  const { data } = await auth.getUser().catch(() => ({ data: { user: null } }));
  return linkEmployee(data.user);
});

/** Shows the page or leaves it, as `elsewhere` decides. A partner on their own pages costs no question about the team. */
async function visit(page: Page, userId: string | null) {
  const partner = userId ? await ownPartner(userId) : null;
  const own = page === "partner" || page === "join";
  const settled = !userId || (own && elsewhere("partner", { signedIn: true, partner, member: null }) === null);
  const member = settled ? null : await findMember(userId);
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

/** Every employee page except /team starts here. `capability` is what the page is for: somebody whose role hasn't got it goes to /team. */
export async function requireMember(capability?: SalesCapability): Promise<TeamMember> {
  const member = (await visit("team", await sessionUserId())).member!;
  if (capability && !can(member.role, capability)) return redirect({ href: "/team", locale: await getLocale() });
  return member;
}

/** For /team and the frame around it, which also open for somebody paused or who left: the page says so. `partner` when they have that side too. */
export async function requireTeamHome(): Promise<{ member: TeamMember; partner: Partner | null }> {
  const { member, partner } = await visit("team_home", await sessionUserId());
  return { member: member!, partner: elsewhere("partner", { signedIn: true, partner, member }) === null ? partner : null };
}
