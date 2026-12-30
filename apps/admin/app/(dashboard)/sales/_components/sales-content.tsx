import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound, unstable_rethrow } from "next/navigation";
import { db } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { hasGrant } from "@workspace/lib/sales/server";
import { Button } from "@workspace/ui/components/button";
import { LoadError, NoAccess, Panel, PanelBody, PanelHeader } from "@/components/admin-ui";
import { checkAdminPermission, getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { loadGivers, type Loaded } from "../_lib/sales-pages.server";
import { COPY } from "../_lib/sales.copy";

/**
 * What every page of the sales team does first: who asks, may they, and the data. An
 * admin without access sees who can give it, on whichever page they opened.
 */
export async function salesContent<T extends object>(label: string, load: (actorId: string) => Promise<Loaded<T>>, show: (page: T) => ReactNode): Promise<ReactNode> {
  const { id: actorId } = await getCurrentAdminUser();
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  let page: Loaded<T>;
  let givers: Awaited<ReturnType<typeof loadGivers>> = [];
  try {
    page = await load(actorId);
    if (page === "no_access") givers = await loadGivers(actorId);
  } catch (error) {
    unstable_rethrow(error);
    logServerError("admin", `sales ${label} load failed`, {}, error);
    return <LoadError message={COPY.loadError} />;
  }
  if (page === "not_found") notFound();
  if (page === "no_access") return <NoSalesAccess givers={givers} />;
  return show(page as T);
}

/** The page's main button, once it is known that the admin may use it. */
export function SalesAction(props: { href: string; label: string }) {
  return (
    <Suspense fallback={null}>
      <AllowedAction {...props} />
    </Suspense>
  );
}

async function AllowedAction({ href, label }: { href: string; label: string }) {
  const { id: actorId } = await getCurrentAdminUser();
  try {
    if (!(await checkAdminPermission("canManageUsers")) || !(await hasGrant(db, actorId, "sales.manage"))) return null;
  } catch (error) {
    unstable_rethrow(error);
    logServerError("admin", "sales access check failed", {}, error);
    return null;
  }
  return (
    <Button asChild>
      <Link href={href}>{label}</Link>
    </Button>
  );
}

function NoSalesAccess({ givers }: { givers: Awaited<ReturnType<typeof loadGivers>> }) {
  const text = COPY.noAccess;
  return (
    <Panel>
      <PanelHeader title={text.title} />
      <PanelBody>
        {givers.length === 0 ? (
          <p className="text-sm">{text.nobody}</p>
        ) : (
          <div className="text-sm">
            <p>{text.ask}</p>
            <ul className="mt-2 list-disc space-y-1 ps-5">
              {givers.map((giver) => (
                <li key={giver.userId}>
                  <bdi>{giver.name || giver.email}</bdi>
                  {giver.name && giver.email && <bdi className="text-muted-foreground"> · {giver.email}</bdi>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}
