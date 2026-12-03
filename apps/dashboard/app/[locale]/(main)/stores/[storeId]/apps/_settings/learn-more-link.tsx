import { useTranslations } from "next-intl";
import { BookOpen } from "lucide-react";

/** "Learn more": the docs page that explains this screen (`docsUrl`), in a new tab. */
export function LearnMoreLink({ href }: { href: string }) {
  const t = useTranslations("developerApi");
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="inline-flex min-h-6 items-center gap-1.5 self-start text-[12.5px] font-bold text-(--s-link) hover:underline max-[600px]:min-h-10"
    >
      <BookOpen className="size-4 shrink-0" aria-hidden />
      {t("learnMore")}
    </a>
  );
}
