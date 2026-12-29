import Image from "next/image";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl, type ChatAbout } from "@workspace/lib/freelancers";
import { TALLABY_DASHBOARD_ORIGIN } from "@workspace/lib/support/contact";
import { cn } from "@workspace/ui/lib/utils";
import { ChatLink } from "@/components/chat/chat-link";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";
import { jsonLd } from "@/lib/public/public.lib";

/* What a service page and a profile page share. */

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", ...data }) }} />;
}

/**
 * The way to the freelancer. How to reach them is never on a public page: the
 * second button opens the same service or profile in the seller dashboard, which
 * shows it to signed-in sellers only (design §5). `path` is that page.
 */
export async function ContactBox({ chat, path, request, save }: { chat: ChatAbout; path: string; /** The service that can be asked for. */ request?: string; /** The save button. */ save: React.ReactNode }) {
  const [t, locale] = await Promise.all([getTranslations("public.contact"), getLocale()]);
  return (
    <div className="flex flex-col gap-3">
      {request && (
        <Button asChild size="wide">
          {/* Not prefetched: signed out, it leads to the sign-in page. */}
          <Link href={`/request/${request}`} prefetch={false} rel="nofollow">
            {t("request")}
          </Link>
        </Button>
      )}
      <ChatLink about={chat} {...(request ? { variant: "outline" } : { size: "wide" })}>
        {t("chat")}
      </ChatLink>
      <Button asChild variant="outline">
        <a href={`${TALLABY_DASHBOARD_ORIGIN}${localePath(path, resolveLocale(locale))}`}>
          {t("button")}
          <ArrowUpRight aria-hidden className="rtl:-scale-x-100" />
        </a>
      </Button>
      {save}
      <p className="text-center text-xs leading-[1.7] text-pretty text-(--s-subtle)">{t("account")}</p>
      <p className="flex items-start gap-2 border-t border-(--s-line-soft) pt-3 text-xs leading-[1.7] text-(--s-muted)">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-(--s-subtle)" />
        {t("deal")}
      </p>
    </div>
  );
}

/** Where the page sits, for people and for search engines. */
export function Crumbs({ label, items }: { label: string; items: { href: string; name: string }[] }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center text-[13px] text-(--s-subtle)">
        {items.map(({ href, name }, index) => (
          <li key={href} className="flex items-center">
            {index > 0 && <span aria-hidden className="px-2">/</span>}
            <Link href={href} className="inline-flex min-h-9 items-center font-semibold text-(--s-link) hover:underline">
              {name}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The first picture large, the others under it. A tap opens the whole picture. */
export async function Pictures({ paths, title }: { paths: string[]; title: string }) {
  const t = await getTranslations("uploads");
  const [first, ...others] = paths;
  if (!first) return null;
  const picture = (path: string, number: number, className: string, sizes: string) => (
    <a href={freelancerImageUrl(path) ?? undefined} target="_blank" rel="noopener" className={cn("relative block overflow-hidden border border-(--s-line) bg-(--s-tint)", className)}>
      <Image src={freelancerImageUrl(path) ?? ""} alt={number === 1 ? title : t("picture", { number })} fill priority={number === 1} sizes={sizes} className="object-cover" />
    </a>
  );
  return (
    <div className="flex flex-col gap-2.5">
      {picture(first, 1, "aspect-[16/10] rounded-(--s-r-card)", "(max-width: 960px) 100vw, 740px")}
      {others.length > 0 && (
        <ul className="grid grid-cols-5 gap-2.5 max-[600px]:grid-cols-4">
          {others.map((path, index) => (
            <li key={path}>{picture(path, index + 2, "aspect-square rounded-(--s-r-row)", "160px")}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Prose({ children }: { children: string }) {
  return (
    <p dir="auto" className="max-w-[68ch] text-[15px] leading-[1.9] [overflow-wrap:anywhere] whitespace-pre-line text-(--s-text)">
      {children}
    </p>
  );
}

export const DETAIL_HEADING = "text-lg leading-[1.5] font-bold text-(--s-ink)";
