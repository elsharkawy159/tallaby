import { DocsSidebar } from "@/components/docs/docs-menu.client";
import { Container } from "@/components/marketing/site/layout-primitives";
import { getDocsMenu } from "@/lib/docs/docs-page-data.server";

// Every docs page is static HTML; the build fails if one would render per request. An unknown page
// or section calls notFound() (the docs 404), as [...rest] does for any deeper address.
export const ensureStatic = "navigation";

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
