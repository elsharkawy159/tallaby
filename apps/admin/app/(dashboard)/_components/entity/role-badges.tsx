import Link from "next/link";
import { cn } from "@workspace/ui/lib/utils";
import { Pill } from "@/components/admin-ui/pill";
import { statusMeta } from "@/components/admin-ui/status";
import { sellerHref } from "./entity-href.lib";

/** Roles worth calling out; `customer` and `seller` are shown by the badges above. */
const STAFF_ROLES = new Set(["admin", "support", "driver", "marketing"]);

/** A Tallaby team role, or nothing for customers and sellers. */
export function StaffRolePill({ role }: { role?: string | null }) {
  return role && STAFF_ROLES.has(role) ? <Pill tone="primary" className="capitalize">{role}</Pill> : null;
}

/**
 * What one account is on Tallaby. Everyone who signs up is a customer; a
 * seller row (same id) makes them a seller too, and the seller badge links
 * to that seller account.
 */
export function RoleBadges({
  role,
  isGuest,
  seller,
  className,
}: {
  role?: string | null;
  isGuest?: boolean | null;
  seller?: { id: string; status?: string | null } | null;
  className?: string;
}) {
  const status = statusMeta("seller", seller?.status ?? "pending");
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
      <Pill>{isGuest ? "Guest" : "Customer"}</Pill>
      {seller ? (
        <Link href={sellerHref(seller.id)} className="rounded-full outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          <Pill tone={status.tone}>
            Seller
            {seller.status && seller.status !== "approved" ? `: ${status.label.toLowerCase()}` : ""}
          </Pill>
        </Link>
      ) : null}
      <StaffRolePill role={role} />
    </span>
  );
}

/** Marks seller@tallaby.com and our other own accounts: their numbers are tests. */
export function OwnAccountPill() {
  return <Pill tone="primary">Tallaby&apos;s own account</Pill>;
}
