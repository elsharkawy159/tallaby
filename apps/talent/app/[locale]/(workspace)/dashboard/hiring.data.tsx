import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SearchForm } from "@/components/public/list-parts";
import { SavedLists } from "@/components/public/saved-lists";
import { Note, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireMember } from "@/lib/auth/session.server";

/** The overview of someone who hires: look for a service, and go back to what they saved. */
export async function HiringOverview() {
  const { userId } = await requireMember();
  const [t, tPublic] = await Promise.all([getTranslations("hiring"), getTranslations("public")]);
  return (
    <>
      <SectionCard title={t("search")} description={t("searchBody")}>
        <SearchForm path="/services" placeholder={tPublic("services.search")} />
      </SectionCard>
      <section aria-labelledby="saved" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="saved" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
            {t("saved")}
          </h2>
          <Link href="/dashboard/saved" className="inline-flex min-h-9 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
            {t("allSaved")}
          </Link>
        </div>
        <SavedLists userId={userId} limit={3} />
      </section>
      <Note icon={MessageCircle}>{t("contact")}</Note>
    </>
  );
}
