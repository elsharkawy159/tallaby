import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Cta, emailFrame, EmailShell, H1, Lead, Pill, SellerHelpLine, Text } from "./kit/components.js";

/*
 * A store owner added this email to their store's staff (ROADMAP.md F-09c).
 * The store appears in the member's store list once they sign in with this
 * email (confirmed). One email per staff row; the backend re-reads the row.
 */

export type StoreStaffEmailRole = "manager" | "orders" | "products" | "website" | "media_buyer";

const copy: Record<
  EmailLocale,
  {
    subject: (store: string) => string;
    pill: string;
    heading: (store: string) => string;
    lead: (store: string, role: string) => string;
    howTo: string;
    noAccount: string;
    cta: string;
    notYou: string;
    roles: Record<StoreStaffEmailRole, string>;
  }
> = {
  ar: {
    subject: (store) => `أضافك متجر ${store} إلى فريقه في طلبي`,
    pill: "فريق المتجر",
    heading: (store) => `أنت الآن في فريق ${store}`,
    lead: (store, role) => `أضافك متجر ${store} إلى فريقه في طلبي بدور: ${role}.`,
    howTo: "ادخل إلى لوحة التحكم بهذا البريد الإلكتروني، وستجد المتجر في قائمة متاجرك.",
    noAccount: "ليس لديك حساب في طلبي؟ أنشئ حسابًا بهذا البريد نفسه وأكّده.",
    cta: "افتح لوحة التحكم",
    notYou: "لا تعرف هذا المتجر؟ تجاهل هذه الرسالة، ولن يتغير شيء.",
    roles: { manager: "مدير المتجر", orders: "مسؤول الطلبات", products: "مسؤول المنتجات", website: "مسؤول الموقع", media_buyer: "مسؤول الإعلانات" },
  },
  en: {
    subject: (store) => `${store} added you to its team on Tallaby`,
    pill: "Store team",
    heading: (store) => `You're on the ${store} team`,
    lead: (store, role) => `${store} added you to its team on Tallaby as ${role}.`,
    howTo: "Sign in to the dashboard with this email and you'll find the store in your store list.",
    noAccount: "No Tallaby account yet? Create one with this same email and confirm it.",
    cta: "Open the dashboard",
    notYou: "Don't know this store? Ignore this email and nothing changes.",
    roles: { manager: "Store manager", orders: "Orders", products: "Products", website: "Website", media_buyer: "Media buyer" },
  },
};

export interface StoreStaffAddedEmailProps {
  locale?: EmailLocale;
  storeName: string;
  role: StoreStaffEmailRole;
  dashboardUrl: string;
}

export function storeStaffAddedSubject(storeName: string, locale: EmailLocale = "ar") {
  return copy[locale].subject(storeName);
}

export function StoreStaffAddedEmail({ locale = "ar", storeName, role, dashboardUrl }: StoreStaffAddedEmailProps) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  return (
    <EmailShell f={f} audience="seller" title={t.subject(storeName)} preview={t.lead(storeName, t.roles[role])} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone="success">
          {t.pill}
        </Pill>
        <H1 f={f}>{t.heading(storeName)}</H1>
        <Lead f={f}>{t.lead(storeName, t.roles[role])}</Lead>
        <Text f={f} pad={8}>
          {t.howTo}
        </Text>
        <Text f={f} pad={8} muted>
          {t.noAccount}
        </Text>
        <Cta f={f} href={dashboardUrl} label={t.cta} />
        <Text f={f} pad={16} muted>
          {t.notYou}
        </Text>
      </Block>
    </EmailShell>
  );
}
