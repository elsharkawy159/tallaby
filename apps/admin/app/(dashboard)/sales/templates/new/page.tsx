import { Suspense } from "react";
import { AdminPage, PageSkeleton } from "@/components/admin-ui";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { menuPage } from "../../../_components/layout/sidebar.config";
import { salesContent } from "../../_components/sales-content";
import { TemplateEditor } from "../../_components/template-form.client";
import { loadTemplate } from "../../_lib/sales-pages.server";
import { COPY } from "../../_lib/sales.copy";

export const metadata = { title: COPY.templates.addTitle };
export const instant = true;

export default function NewSalesTemplatePage() {
  return (
    <AdminPage width="narrow" header={<IdentityHeader back={{ href: "/sales/templates", label: menuPage("/sales/templates").title }} title={COPY.templates.addTitle} />}>
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <NewTemplateContent />
      </Suspense>
    </AdminPage>
  );
}

const NewTemplateContent = () =>
  salesContent(
    "new template",
    (actorId) => loadTemplate(actorId, null),
    (page) => <TemplateEditor page={page} />,
  );
