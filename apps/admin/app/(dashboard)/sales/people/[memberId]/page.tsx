import { Suspense } from "react";
import { io } from "next/cache";
import { cairoToday } from "@workspace/lib/admin";
import { AdminPage, PageSkeleton, Pill, StatusBadge } from "@/components/admin-ui";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { menuPage } from "../../../_components/layout/sidebar.config";
import { PersonRecord } from "../../_components/person-record.client";
import { salesContent } from "../../_components/sales-content";
import { loadPerson } from "../../_lib/sales-pages.server";
import { COPY, ROLE_LABELS } from "../../_lib/sales.copy";

export const metadata = { title: "Sales person" };
export const instant = true;

interface PageProps {
  params: Promise<{ memberId: string }>;
  searchParams: Promise<{ added?: string }>;
}

export default function SalesPersonPage(props: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <PersonContent {...props} />
    </Suspense>
  );
}

/** `?added=1`: just added, so the page says that no email was sent. */
async function PersonContent({ params, searchParams }: PageProps) {
  const [{ memberId }, { added }] = await Promise.all([params, searchParams]);
  await io();
  const today = cairoToday();
  return salesContent(
    "person",
    (actorId) => loadPerson(actorId, memberId),
    (page) => (
      <AdminPage
        width="narrow"
        header={
          <IdentityHeader
            back={{ href: "/sales/people", label: menuPage("/sales/people").title }}
            avatar={{ kind: "person", name: page.person.name, src: page.person.avatarUrl, seed: page.person.id }}
            title={page.person.name}
            badges={
              <>
                <StatusBadge kind="salesMember" status={page.person.status} />
                {page.loginDeleted && page.person.status !== "ended" && <Pill tone="danger">{COPY.people.loginDeleted}</Pill>}
              </>
            }
            subtitle={
              <>
                {ROLE_LABELS[page.person.role]} · <bdi>{page.person.email}</bdi>
              </>
            }
          />
        }
      >
        <PersonRecord page={page} today={today} added={added === "1"} />
      </AdminPage>
    ),
  );
}
