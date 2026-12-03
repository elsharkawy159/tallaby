import { DocsSidebar } from "@/components/docs/docs-menu.client";
import { Container } from "@/components/marketing/site/layout-primitives";
import { getDocsMenu } from "@/lib/docs/docs-page-data.server";

/** A docs page beside the menu, which stays in place (and keeps its scroll) between pages. */
export default async function DocsPagesLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <Container className="lg:grid lg:grid-cols-[256px_minmax(0,1fr)] lg:gap-10 xl:gap-14">
      <DocsSidebar menu={await getDocsMenu(locale)} />
      {children}
    </Container>
  );
}
