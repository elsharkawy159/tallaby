export const SETUP_STEPS = ["link", "found", "look", "install"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** Where someone goes on: what is done is known from the website itself, so nothing else is saved. */
export function stepOf({ scope, ready, verified }: { scope: { siteId: string }; ready: boolean; verified: boolean }): string {
  return verified ? `/sites/${scope.siteId}` : `/start/${scope.siteId}${ready ? "/look" : ""}`;
}
