import { Suspense } from "react";
import { io } from "next/cache";
import { cairoToday } from "@workspace/lib/admin";
import { AdminPage, PageSkeleton } from "@/components/admin-ui";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { menuPage } from "../../../_components/layout/sidebar.config";
import { NewPersonForm } from "../../_components/person-form.client";
import { salesContent } from "../../_components/sales-content";
import { loadNewPerson } from "../../_lib/sales-pages.server";
import { COPY } from "../../_lib/sales.copy";

export const metadata = { title: COPY.person.addTitle };
export const instant = true;

export default function NewSalesPersonPage() {
  return (
    <AdminPage width="narrow" header={<IdentityHeader back={{ href: "/sales/people", label: menuPage("/sales/people").title }} title={COPY.person.addTitle} />}>
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <NewPersonContent />
      </Suspense>
    </AdminPage>
  );
}

async function NewPersonContent() {
  await io();
  const today = cairoToday();
  return salesContent("new person", loadNewPerson, (page) => <NewPersonForm page={page} today={today} />);
}
