/**
 * Roles of the Tallaby sales team (ROADMAP.md F-202d). Pages and actions ask for a
 * capability, never for a role name, so a new role is one more entry here.
 */

export type SalesRole = "specialist" | "manager";

export type SalesCapability =
  | "leads.own"
  | "leads.team"
  | "leads.assign"
  | "merchants.own"
  | "merchants.team"
  | "invites.send"
  | "targets.own"
  | "incentives.own"
  | "team.performance"
  | "reports.own"
  | "reports.team";

const OWN_WORK = ["leads.own", "merchants.own", "invites.send", "targets.own", "incentives.own", "reports.own"] as const satisfies readonly SalesCapability[];

export const SALES_ROLES: Record<SalesRole, { capabilities: readonly SalesCapability[] }> = {
  specialist: { capabilities: OWN_WORK },
  // A manager can have a personal plan too. Their team's money isn't a capability: they never see it.
  manager: { capabilities: [...OWN_WORK, "leads.team", "leads.assign", "merchants.team", "team.performance", "reports.team"] },
};

export function can(role: SalesRole, capability: SalesCapability): boolean {
  return SALES_ROLES[role].capabilities.includes(capability);
}
