import Image from "next/image";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { INVITE_CLIENT_NAMESPACES, pickMessages } from "@/i18n/client-messages.lib";
import { loadAllMessages } from "@/i18n/messages";

/** The logo above one card, for the pages a merchant opens from an invite email (F-202d). */
export async function InviteFrame({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = pickMessages(await loadAllMessages(locale), INVITE_CLIENT_NAMESPACES);
  return (
    <div className="site-fog grid min-h-dvh grid-cols-1 place-items-center overflow-x-hidden px-4 py-10 text-ink-700">
      <main className="relative z-[1] flex w-full min-w-0 max-w-[460px] flex-col items-center">
        <Link href={locale === "ar" ? "/" : `/${locale}`} className="mb-7">
          <Image src="/logo-primary.png" alt="Tallaby" width={180} height={46} priority className="h-auto w-[150px] dark:hidden" />
          <Image src="/logo-white.png" alt="Tallaby" width={180} height={46} className="hidden h-auto w-[150px] dark:block" />
        </Link>
        <div className="w-full rounded-[20px] border border-line bg-surface p-[22px] shadow-[0_18px_50px_rgba(13,55,67,0.08)] sm:p-8">
          <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
        </div>
      </main>
    </div>
  );
}
