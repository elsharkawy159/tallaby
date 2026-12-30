import { getLocale, getTranslations } from "next-intl/server";
import { currencyDefaultLabel, formatPricePlain } from "@workspace/lib";
import { loadAffiliatePortal, type PortalStore } from "@workspace/lib/store-affiliates/server";
import { signOut } from "./affiliate.actions";
import { CopyLink } from "./copy-link.client";

const intl = (locale: string) => (locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG");

function formatters(locale: string) {
  const number = new Intl.NumberFormat(intl(locale));
  const percent = new Intl.NumberFormat(intl(locale), { style: "percent", maximumFractionDigits: 2 });
  const day = new Intl.DateTimeFormat(intl(locale), { dateStyle: "medium", timeZone: "Africa/Cairo" });
  return {
    number: (value: number) => number.format(value),
    percent: (value: number) => percent.format(value / 100),
    day: (value: string) => day.format(new Date(value)),
    // Pounds read "جنيه" in Arabic, as on every Tallaby page. Intl's left-to-right mark before a
    // negative number would turn the whole amount around inside its <bdi>, so it goes.
    money: (value: number, currency: string) =>
      formatPricePlain(value, locale, locale === "ar" && currency === "EGP" ? "ج.م" : currencyDefaultLabel(currency)).replace(/\u200e/g, ""),
  };
}

/** Everything one email earns, store by store. It holds no customer and no order number (loadAffiliatePortal). */
export async function AffiliatePortal({ email }: { email: string }) {
  const [t, locale, stores] = await Promise.all([getTranslations("affiliatePortal"), getLocale(), loadAffiliatePortal(email)]);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-(--a-ink)">{t("title")}</h1>
          <p className="text-sm text-(--a-muted)">
            {t.rich("signedInAs", {
              email: () => (
                <bdi dir="ltr" className="break-all">
                  {email}
                </bdi>
              ),
            })}
          </p>
        </div>
        <form action={signOut}>
          <button type="submit" className="min-h-10 rounded-full border border-(--a-line) bg-white px-4 text-sm font-semibold text-(--a-ink) hover:border-(--a-brand)">
            {t("signOut")}
          </button>
        </form>
      </div>
      {stores.length === 0 ? <p className="rounded-2xl border border-(--a-line) bg-white p-6 text-sm">{t("empty")}</p> : <p className="text-sm text-(--a-muted)">{t("paidBy")}</p>}
      {stores.map((store) => (
        <StoreCard key={store.id} store={store} locale={locale} />
      ))}
    </div>
  );
}

async function StoreCard({ store, locale }: { store: PortalStore; locale: string }) {
  const t = await getTranslations("affiliatePortal");
  const f = formatters(locale);
  const code = new URL(store.link).searchParams.get("aff") ?? "";
  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-(--a-line) bg-white p-5">
      <div>
        <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold text-(--a-ink)">
          <bdi className="break-words">{store.storeName}</bdi>
          <span className={store.active ? "rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs text-emerald-800" : "rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600"}>
            {store.active ? t("active") : t("inactive")}
          </span>
        </h2>
        <p className="text-sm leading-7">
          {store.commissionType === "percent"
            ? t("termsPercent", { value: f.percent(store.commissionValue) })
            : t.rich("termsFixed", { amount: () => <bdi>{f.money(store.commissionValue, store.currency)}</bdi> })}{" "}
          {t("cookie", { days: store.cookieDays })}
        </p>
      </div>

      {store.active && (
        <div>
          <h3 className="text-xs text-(--a-muted)">{t("link")}</h3>
          <div className="mt-1 flex items-center gap-2 rounded-xl border border-(--a-line) py-1 ps-3 pe-1">
            <span dir="ltr" className="min-w-0 flex-1 text-start text-sm break-all text-(--a-ink) select-all">
              {store.link}
            </span>
            <CopyLink link={store.link} />
          </div>
          <p className="mt-1 text-xs leading-6 text-(--a-muted)">
            {t.rich("linkNote", {
              code: () => (
                <bdi dir="ltr" className="font-semibold">
                  ?aff={code}
                </bdi>
              ),
            })}
          </p>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3">
        <Stat label={t("clicks")} value={f.number(store.clicks)} />
        <Stat label={t("orders")} value={f.number(store.orders)} />
      </dl>
      {store.money.map((m) => (
        <div key={m.currency}>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(["pending", "earned", "paid", "owed"] as const).map((key) => (
              <Stat key={key} label={t(key)} value={f.money(m[key] / 100, m.currency)} />
            ))}
          </dl>
          {m.owed < 0 && <p className="mt-2 text-xs text-(--a-muted)">{t("negative")}</p>}
        </div>
      ))}

      <div>
        <h3 className="text-sm font-bold text-(--a-ink)">{t("recentOrders")}</h3>
        {store.recentOrders.length === 0 ? (
          <p className="mt-1 text-sm text-(--a-muted)">{t("noOrders")}</p>
        ) : (
          <ul className="mt-1 divide-y divide-(--a-line)">
            {store.recentOrders.map((order, index) => (
              <li key={index} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>{f.day(order.createdAt)}</span>
                <span className="text-(--a-muted)">{t(`states.${order.state}`)}</span>
                <b className={order.state === "cancelled" ? "text-(--a-muted) line-through" : "text-(--a-ink)"}>
                  <bdi>{f.money(order.piastres / 100, order.currency)}</bdi>
                </b>
              </li>
            ))}
          </ul>
        )}
      </div>
      {store.payouts.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-(--a-ink)">{t("payments")}</h3>
          <ul className="mt-1 divide-y divide-(--a-line)">
            {store.payouts.map((payout, index) => (
              <li key={index} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>{f.day(payout.createdAt)}</span>
                <b className="text-(--a-ink)">
                  <bdi>{f.money(payout.piastres / 100, payout.currency)}</bdi>
                </b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-(--a-page) px-3 py-2.5">
      <dt className="text-xs text-(--a-muted)">{label}</dt>
      <dd className="font-bold break-words text-(--a-ink) tabular-nums">
        <bdi>{value}</bdi>
      </dd>
    </div>
  );
}
