import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { StopInvites } from "@/components/marketing/invite/stop-invites.client";
import { CONTACT } from "@/lib/marketing/site.lib";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inviteStop");
  return { title: t("title") };
}

/**
 * "Don't email me again" in an invite email (F-202d). Opening it changes nothing and looks
 * nothing up, because mail apps open links by themselves: only the button does.
 */
export default async function StopInvitesPage() {
  const [t, locale] = await Promise.all([getTranslations("inviteStop"), getLocale()]);
  return (
    <div className="site-fog grid min-h-dvh place-items-center overflow-x-hidden px-4 py-10 text-ink-700">
      <main className="relative z-[1] flex w-full max-w-[440px] flex-col items-center text-center">
        <Link href={locale === "ar" ? "/" : `/${locale}`} className="mb-8">
          <Image src="/logo-primary.png" alt="Tallaby" width={180} height={46} priority className="h-auto w-[150px] dark:hidden" />
          <Image src="/logo-white.png" alt="Tallaby" width={180} height={46} className="hidden h-auto w-[150px] dark:block" />
        </Link>
        <StopInvites
          copy={{
            title: t("title"),
            body: t("body"),
            button: t("button"),
            doneTitle: t("doneTitle"),
            doneBody: t("doneBody"),
            errors: {
              invalid: t.rich("invalid", {
                email: CONTACT.email,
                mail: (text) => (
                  <a href={`mailto:${CONTACT.email}`} dir="ltr" className="font-semibold text-ink-brand underline underline-offset-4">
                    {text}
                  </a>
                ),
              }),
              busy: t("busy"),
              failed: t("failed"),
            },
          }}
        />
        {/* A full page load, so tallaby.com starts afresh without this address. */}
        <a href={locale === "ar" ? "/" : `/${locale}`} className="mt-8 text-sm font-semibold text-ink-brand underline underline-offset-4">
          {t("home")}
        </a>
      </main>
    </div>
  );
}
