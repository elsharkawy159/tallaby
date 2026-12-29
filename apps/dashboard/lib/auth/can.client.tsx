"use client";

import { createContext, Suspense, use, type ReactNode } from "react";
import type { StaffPermission } from "@workspace/lib/staff";

/**
 * What the page's user may do in its store, for hiding the buttons that would
 * only be refused (F-196). Presentation only: every server action checks the
 * permission itself (rule 5).
 */
type Granted = readonly StaffPermission[] | null;

const AccessContext = createContext<Granted | Promise<Granted>>(null);

/** `permissions`: the checked actor's, or a promise of them on a page that shows before its data. */
export function AccessProvider({ permissions, children }: { permissions: Granted | Promise<Granted>; children: ReactNode }) {
  return <AccessContext value={permissions}>{children}</AccessContext>;
}

/** Suspends while a page's permissions are on their way. Without a provider everything is allowed (the owner's own pages). */
export function useCan(): (permission: StaffPermission) => boolean {
  const value = use(AccessContext);
  const granted = value instanceof Promise ? use(value) : value;
  return (permission) => granted === null || granted.includes(permission);
}

/** Children only for someone with the permission; shown until it is known, so an owner's buttons never blink. */
export function Can({ to, children }: { to: StaffPermission; children: ReactNode }) {
  return (
    <Suspense fallback={children}>
      <Allowed to={to}>{children}</Allowed>
    </Suspense>
  );
}

function Allowed({ to, children }: { to: StaffPermission; children: ReactNode }) {
  return useCan()(to) ? children : null;
}
