import { Suspense } from "react";
import { AdminPage, PageSkeleton } from "@/components/admin-ui";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { menuPage } from "../../../_components/layout/sidebar.config";
import { salesContent } from "../../_components/sales-content";
import { LEADS_COPY } from "../../_lib/leads.copy";
import { loadImport } from "../_lib/leads-pages.server";
import { EarlierImports } from "./_components/earlier-imports";
import { ImportWizard } from "./_components/import-wizard.client";

export const metadata = { title: LEADS_COPY.import.title };
export const instant = true;

export default function ImportLeadsPage() {
  return (
    <AdminPage
      width="narrow"
      header={<IdentityHeader back={{ href: "/sales/leads", label: menuPage("/sales/leads").title }} title={LEADS_COPY.import.title} subtitle={`${LEADS_COPY.import.intro} ${LEADS_COPY.import.rule}`} />}
    >
      <Suspense fallback={<PageSkeleton kind="detail" />}>
        <ImportContent />
      </Suspense>
    </AdminPage>
  );
}

async function ImportContent() {
  return salesContent("import", loadImport, ({ imports, ...receivers }) => (
    <>
      <ImportWizard receivers={receivers} />
      <EarlierImports imports={imports} />
    </>
  ));
}
