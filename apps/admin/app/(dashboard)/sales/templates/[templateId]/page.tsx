import { Suspense } from "react";
import { AdminPage, PageSkeleton, Pill } from "@/components/admin-ui";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { menuPage } from "../../../_components/layout/sidebar.config";
import { salesContent } from "../../_components/sales-content";
import { TemplateEditor } from "../../_components/template-form.client";
import { loadTemplate } from "../../_lib/sales-pages.server";
import { COPY } from "../../_lib/sales.copy";

export const metadata = { title: "Plan template" };
export const instant = true;

interface PageProps {
  params: Promise<{ templateId: string }>;
}

export default function SalesTemplatePage({ params }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="form" />}>
      <TemplateContent params={params} />
    </Suspense>
  );
}

async function TemplateContent({ params }: PageProps) {
  const { templateId } = await params;
  return salesContent(
    "template",
    (actorId) => loadTemplate(actorId, templateId),
    (page) => (
      <AdminPage
        width="narrow"
        header={
          <IdentityHeader
            back={{ href: "/sales/templates", label: menuPage("/sales/templates").title }}
            title={page.template?.name}
            badges={page.template?.archived && <Pill>{COPY.templates.archived}</Pill>}
          />
        }
      >
        <TemplateEditor page={page} />
      </AdminPage>
    ),
  );
}
