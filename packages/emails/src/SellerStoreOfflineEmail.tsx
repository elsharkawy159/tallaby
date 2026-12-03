import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Cta, emailFrame, EmailShell, H1, isolateLtr, Lead, Pill, SectionTitle, SellerHelpLine, Text } from "./kit/components.js";

/*
 * The trial emails without a top-up, each once per seller (ROADMAP.md F-113 and
 * F-126, owner 2026-11-26 and 2026-12-03; docs/seller-top-up-rules.md §4):
 * - `soon`: the trial ends within 24 hours;
 * - `offline`: it ended and every store is offline;
 * - `reminder`: the stores are still offline two days later. The last one.
 * Arabic is what goes out; English exists for the preview. Fees and amounts
 * come from code as props.
 */

export type SellerStoreOfflineStage = "soon" | "offline" | "reminder";

type StageCopy = {
  subject: string;
  pill: string;
  heading: string;
  leadOne: (store: string) => string;
  leadMany: string;
  /** What to do, with the smallest top-up. */
  action: (min: string) => string;
};

const copy: Record<
  EmailLocale,
  Record<SellerStoreOfflineStage, StageCopy> & {
    cta: string;
    howTitle: string;
    never: string;
    feeOnDelivery: (fee: string) => string;
    feePerOrder: (fee: string) => string;
    methods: string;
    direct: string;
  }
> = {
  ar: {
    soon: {
      subject: "متجرك سيتوقف خلال 24 ساعة. اشحن محفظتك الآن",
      pill: "باقي أقل من 24 ساعة",
      heading: "متجرك سيتوقف خلال 24 ساعة",
      leadOne: (store) => `تنتهي الأيام المجانية خلال 24 ساعة، وبعدها يتوقف متجرك «${store}»: لن يراه الزوار ولن يستقبل طلبات جديدة.`,
      leadMany: "تنتهي الأيام المجانية خلال 24 ساعة، وبعدها تتوقف كل متاجرك: لن يراها الزوار ولن تستقبل طلبات جديدة.",
      action: (min) => `اشحن محفظتك بمبلغ ${min} الآن، ويستمر متجرك في العمل.`,
    },
    offline: {
      subject: "متجرك متوقف الآن. اشحن محفظتك لتشغيله",
      pill: "المتجر متوقف",
      heading: "متجرك متوقف الآن",
      leadOne: (store) =>
        `انتهت الأيام المجانية دون شحن المحفظة، لذلك توقف متجرك «${store}». يرى الزوار أن المتجر غير متاح، ولا يمكنهم إرسال طلبات جديدة.`,
      leadMany: "انتهت الأيام المجانية دون شحن المحفظة، لذلك توقفت كل متاجرك. يرى الزوار أن المتجر غير متاح، ولا يمكنهم إرسال طلبات جديدة.",
      action: (min) => `اشحن محفظتك بمبلغ ${min} الآن، ويعود متجرك للعمل فورًا.`,
    },
    reminder: {
      subject: "متجرك ما زال متوقفًا. شغّله الآن",
      pill: "آخر تذكير",
      heading: "متجرك ما زال متوقفًا",
      leadOne: (store) => `متجرك «${store}» متوقف ولا يستقبل طلبات. منتجاتك وتصميم متجرك محفوظة كما تركتها.`,
      leadMany: "متاجرك متوقفة ولا تستقبل طلبات. منتجاتك وتصميم متاجرك محفوظة كما تركتها.",
      action: (min) => `اشحن محفظتك بمبلغ ${min}، ويعود متجرك للعمل فورًا. هذا آخر تذكير نرسله لك بشحن المحفظة.`,
    },
    cta: "اشحن محفظتك",
    howTitle: "كيف تعمل المحفظة",
    never: "رصيدك لا تنتهي صلاحيته.",
    feeOnDelivery: (fee) => `لا يوجد اشتراك شهري في الباقة المجانية: نخصم ${fee} فقط عند توصيل كل طلب.`,
    feePerOrder: (fee) => `لا يوجد اشتراك شهري في الباقة المجانية: نخصم ${fee} فقط عن كل طلب جديد.`,
    methods: "ادفع ببطاقة أو ميزة أو محفظة إلكترونية ويُضاف الرصيد فورًا، أو بتحويل InstaPay ويُضاف بعد المراجعة.",
    direct: "قيمة الطلبات تصلك أنت مباشرة، ولا تُضاف للمحفظة.",
  },
  en: {
    soon: {
      subject: "Your store goes offline within 24 hours. Top up now",
      pill: "Less than 24 hours left",
      heading: "Your store goes offline within 24 hours",
      leadOne: (store) => `Your free days end within 24 hours. After that ${store} goes offline: visitors can't see it and it takes no new orders.`,
      leadMany: "Your free days end within 24 hours. After that all your stores go offline: visitors can't see them and they take no new orders.",
      action: (min) => `Top up your wallet with ${min} now and your store stays online.`,
    },
    offline: {
      subject: "Your store is offline. Top up to turn it back on",
      pill: "Store offline",
      heading: "Your store is offline",
      leadOne: (store) =>
        `Your free days ended without a wallet top-up, so ${store} is now offline. Visitors see that the store is unavailable and can't place new orders.`,
      leadMany: "Your free days ended without a wallet top-up, so all your stores are now offline. Visitors see that the store is unavailable and can't place new orders.",
      action: (min) => `Top up your wallet with ${min} now and your store comes back online right away.`,
    },
    reminder: {
      subject: "Your store is still offline. Turn it back on",
      pill: "Last reminder",
      heading: "Your store is still offline",
      leadOne: (store) => `${store} is offline and takes no orders. Your products and design are saved just as you left them.`,
      leadMany: "Your stores are offline and take no orders. Your products and designs are saved just as you left them.",
      action: (min) => `Top up your wallet with ${min} and your store comes back online right away. This is the last top-up reminder we'll send you.`,
    },
    cta: "Top up your wallet",
    howTitle: "How the wallet works",
    never: "Your balance never expires.",
    feeOnDelivery: (fee) => `The Free plan has no monthly fee: we take only ${fee} when each order is delivered.`,
    feePerOrder: (fee) => `The Free plan has no monthly fee: we take only ${fee} for each new order.`,
    methods: "Pay by card, Meeza or e-wallet and the balance is added at once, or by InstaPay transfer and it is added after review.",
    direct: "Your customers pay you directly. Order amounts never go into the wallet.",
  },
};

export interface SellerStoreOfflineEmailProps {
  stage: SellerStoreOfflineStage;
  locale?: EmailLocale;
  /** The primary (else oldest) store's name. */
  storeName: string;
  /** Live stores of the seller; more than one says "all your stores". */
  storeCount: number;
  /** The dashboard wallet page (absolute). */
  walletUrl: string;
  /** The Free plan's per-order fee, formatted (e.g. "$0.03"). */
  orderFee: string;
  /** The smallest top-up, formatted (e.g. "$5"). */
  minTopUp: string;
  /** The smallest top-up in EGP at today's rate, formatted ("≈ 270 جنيه"); without it only dollars are shown. */
  minTopUpEgp?: string | null | undefined;
  /** The `fee_on_delivery` switch: the fee is taken on delivery, not when the order is placed. */
  feeOnDelivery: boolean;
}

export function sellerStoreOfflineSubject(stage: SellerStoreOfflineStage, locale: EmailLocale = "ar") {
  return copy[locale][stage].subject;
}

export function SellerStoreOfflineEmail({
  stage,
  locale = "ar",
  storeName,
  storeCount,
  walletUrl,
  orderFee,
  minTopUp,
  minTopUpEgp,
  feeOnDelivery,
}: SellerStoreOfflineEmailProps) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  const text = t[stage];
  const fee = isolateLtr(orderFee);
  const min = minTopUpEgp ? `${isolateLtr(minTopUp)} (${minTopUpEgp})` : isolateLtr(minTopUp);
  const lead = storeCount > 1 ? text.leadMany : text.leadOne(storeName);

  return (
    <EmailShell f={f} audience="seller" title={text.subject} preview={lead} headerMeta={storeName} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 8px">
        <Pill f={f} tone="warning">
          {text.pill}
        </Pill>
        <H1 f={f}>{text.heading}</H1>
        <Lead f={f}>{lead}</Lead>
        <Lead f={f}>{text.action(min)}</Lead>
        <Cta f={f} href={walletUrl} label={t.cta} />
      </Block>
      <Block f={f} divider padding="0 32px 32px" last>
        <SectionTitle f={f}>{t.howTitle}</SectionTitle>
        <Text f={f} pad={10}>
          {t.never}
        </Text>
        <Text f={f} pad={8}>
          {feeOnDelivery ? t.feeOnDelivery(fee) : t.feePerOrder(fee)}
        </Text>
        <Text f={f} pad={8}>
          {t.methods}
        </Text>
        <Text f={f} pad={8}>
          {t.direct}
        </Text>
      </Block>
    </EmailShell>
  );
}
