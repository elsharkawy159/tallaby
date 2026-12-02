// The root layout has no CSS of its own (see app/[locale]/layout.tsx). Not the
// shared globals.css: a not-found boundary's CSS is preloaded on every page
// under it (see not-found.css).
import "./not-found.css";
// The button module, not the components barrel: this boundary's client code
// ships with the root layout on every page.
import { Button } from "@workspace/ui/components/button";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <main
      className="grid min-h-full place-items-center bg-white px-6 py-24 sm:py-32 lg:px-8"
      data-page-state="not-found"
    >
      <div className="text-center">
        <p className="text-base font-semibold text-primary">404</p>
        <h1 className="mt-4 text-5xl font-semibold tracking-tight text-balance text-gray-900 sm:text-7xl">
          {t("pageNotFound")}
        </h1>
        <p className="mt-6 text-lg font-medium text-pretty text-gray-500 sm:text-xl/8">
          {t("sorryNotFound")}
        </p>
        <div className="mt-10 flex items-center justify-center gap-x-6">
          <Button asChild>
            <Link href="/">{t("goBackHome")}</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/contact" className="text-gray-900">
              {t("contactSupport")} <ChevronRight className="size-4 rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
