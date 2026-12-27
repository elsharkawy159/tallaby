"use client";

import { useEffect, useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Globe, Loader2, Search, ShoppingCart } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CheckRow, ChoiceCheck, Field, FieldRow, NativeSelect, Note, SectionCard, SellerButton, TextInput } from "@/components/seller-ui";
import { Modal } from "@/components/seller-ui/modal.client";
import { formatPiastres } from "@/lib/i18n/format";
import { NAMECOM_REGISTRATION_AGREEMENT_URL, REGISTRANT_RIGHTS_URL } from "@workspace/lib/domains";
import { domainContactErrors, type DomainContactInput } from "@workspace/lib/domains/dto";
import type { DomainBuyingState, DomainOption, DomainOrderView } from "@workspace/lib/domains/server";
import { buyDomainAction, getDomainOrderAction, searchDomainsAction } from "@/actions/domain-purchase";

/** Countries offered in the owner form, Egypt first. */
const COUNTRIES = ["EG", "SA", "AE", "KW", "QA", "BH", "OM", "JO", "LB", "IQ", "LY", "MA", "TN", "DZ", "SD", "PS", "TR", "GB", "US", "DE", "FR", "CA"];

const OPEN = new Set(["charged", "registering", "unknown", "registered", "connecting", "connect_failed"]);

const EMPTY_CONTACT: DomainContactInput = {
  firstName: "",
  lastName: "",
  companyName: "",
  address1: "",
  address2: "",
  city: "",
  state: "",
  zip: "",
  country: "EG",
  phone: "",
  email: "",
};

type Step = "paid" | "registering" | "connecting" | "live";

function stepOf(status: string): Step {
  if (status === "connected") return "live";
  if (status === "registered" || status === "connecting" || status === "connect_failed") return "connecting";
  if (status === "registering" || status === "unknown") return "registering";
  return "paid";
}

/**
 * Store settings › Domain › Buy a domain (ROADMAP.md F-133f): search, pick,
 * pay from the wallet, and watch it connect. Shown on the primary store while
 * the `domain_purchase` switch is on and the store has no custom domain.
 */
export function DomainBuyCard({
  storeId,
  state,
  hasDomain,
  readOnly,
}: {
  storeId: string;
  state: DomainBuyingState;
  hasDomain: boolean;
  readOnly: boolean;
}) {
  const t = useTranslations("domainSeo.domain.purchase");
  const locale = useLocale();
  const [order, setOrder] = useState<DomainOrderView | null>(state.latestOrder);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<DomainOption[] | null>(null);
  const [picked, setPicked] = useState<DomainOption | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const open = order && OPEN.has(order.status);

  // Poll an open order every 5 s; the action also moves it a step.
  useEffect(() => {
    if (!order || !OPEN.has(order.status)) return;
    const id = window.setInterval(async () => {
      const next = await getDomainOrderAction(storeId, order.id);
      if (next) setOrder(next);
    }, 5_000);
    return () => window.clearInterval(id);
  }, [order, storeId]);

  const money = (piastres: number | null) => (piastres === null ? "—" : formatPiastres(piastres, locale));

  if (hasDomain && !open && order?.status !== "connected") return null;

  if (order && (open || order.status === "connected")) {
    const step = stepOf(order.status);
    const steps: Step[] = ["paid", "registering", "connecting", "live"];
    const current = steps.indexOf(step);
    return (
      <SectionCard id="buy-domain-order" icon={Globe} title={t("progress.title")} description={<bdi dir="ltr">{order.domain}</bdi>}>
        <ol className="grid grid-cols-4 gap-2 max-[600px]:grid-cols-2">
          {steps.map((s, i) => (
            <li
              key={s}
              className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-[12.5px] font-bold ${
                i < current || step === "live" ? "bg-success-soft text-success" : i === current ? "bg-(--s-tint) text-(--s-ink)" : "bg-(--s-tint) text-(--s-faint)"
              }`}
            >
              {i < current || step === "live" ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              ) : i === current ? (
                <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
              ) : (
                <span className="size-4 shrink-0 rounded-full border-2 border-current" aria-hidden />
              )}
              {t(`progress.steps.${s}`)}
            </li>
          ))}
        </ol>
        {step === "live" ? (
          <Note tone="success">{t("progress.live", { domain: order.domain })}</Note>
        ) : (
          <Note>{t("progress.wait")}</Note>
        )}
        {(step === "connecting" || step === "live") && <Note tone="amber">{t("progress.verifyEmail")}</Note>}
      </SectionCard>
    );
  }

  const search = (event: React.FormEvent) => {
    event.preventDefault();
    if (!query.trim()) return;
    setSearchError(null);
    setPicked(null);
    startSearch(async () => {
      const result = await searchDomainsAction(storeId, query);
      if (result.ok) {
        setOptions(result.options);
        setPicked(result.options.find((o) => o.available) ?? null);
      } else {
        setOptions(null);
        setSearchError(t(`errors.${result.error}`));
      }
    });
  };

  return (
    <SectionCard id="buy-domain-shop" icon={ShoppingCart} title={t("title")} description={t("description")}>
      {order?.status === "refunded" && (
        <Note tone="danger">{t("refunded", { domain: order.domain, amount: money(order.pricePiastres), reason: t(`reasons.${order.reason ?? "other"}`) })}</Note>
      )}
      {state.owned
        .filter((o) => !o.connected)
        .map((o) => (
          <Note key={o.domain}>{t("ownedNotConnected", { domain: o.domain })}</Note>
        ))}

      <form onSubmit={search} className="flex gap-2 max-[600px]:flex-col">
        <TextInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          dir="ltr"
          maxLength={100}
          disabled={readOnly}
          className="min-[601px]:flex-1"
        />
        <SellerButton type="submit" variant="solid" disabled={readOnly || searching || !query.trim()}>
          {searching ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
          {t("search")}
        </SellerButton>
      </form>
      {searchError && <Note tone="danger">{searchError}</Note>}

      {options && options.length === 0 && <Note>{t("noResults")}</Note>}
      {options && options.length > 0 && (
        <ul className="flex flex-col gap-2" role="radiogroup" aria-label={t("resultsLabel")}>
          {options.map((o) => {
            const selected = picked?.domain === o.domain;
            return (
              <li key={o.domain}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!o.available || readOnly}
                  onClick={() => setPicked(o)}
                  className={`relative flex w-full items-center gap-3 max-[600px]:flex-wrap max-[600px]:gap-1 rounded-2xl border-[1.5px] p-3.5 pe-10 text-start transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55 ${
                    selected ? "border-(--s-primary) bg-(--s-tint)" : "border-(--s-field) bg-(--s-surface) hover:border-(--s-outline)"
                  }`}
                >
                  <span className="min-w-0 flex-1 max-[600px]:basis-full">
                    <bdi dir="ltr" className="block font-montserrat text-sm font-bold [overflow-wrap:anywhere] text-(--s-ink) rtl:text-right">
                      {o.domain}
                    </bdi>
                    <small className="block text-xs text-(--s-subtle)">
                      {o.available ? t("renewsAt", { amount: money(o.renewalPiastres) }) : t("taken")}
                    </small>
                  </span>
                  {o.available && <b className="shrink-0 text-sm text-(--s-ink)">{t("firstYearPrice", { amount: money(o.pricePiastres) })}</b>}
                  <ChoiceCheck selected={selected} middle />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {picked && (
        <div className="flex justify-end">
          <SellerButton variant="amber" onClick={() => setCheckoutOpen(true)} disabled={readOnly}>
            {t("continue", { domain: picked.domain })}
          </SellerButton>
        </div>
      )}

      {picked && (
        <CheckoutDialog
          open={checkoutOpen}
          onOpenChange={setCheckoutOpen}
          storeId={storeId}
          option={picked}
          initialContact={state.lastContact ?? null}
          onOrder={(o) => {
            setCheckoutOpen(false);
            setOrder(o);
          }}
        />
      )}
    </SectionCard>
  );
}

function CheckoutDialog({
  open,
  onOpenChange,
  storeId,
  option,
  initialContact,
  onOrder,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeId: string;
  option: DomainOption;
  initialContact: Partial<DomainContactInput> | null;
  onOrder: (order: DomainOrderView) => void;
}) {
  const t = useTranslations("domainSeo.domain.purchase");
  const locale = useLocale();
  const [contact, setContact] = useState<DomainContactInput>({ ...EMPTY_CONTACT, ...(initialContact ?? {}) });
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof DomainContactInput, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [lowBalance, setLowBalance] = useState(false);
  const [pending, startPay] = useTransition();
  const regionNames = useMemo(() => new Intl.DisplayNames([locale], { type: "region" }), [locale]);

  const set = (key: keyof DomainContactInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setContact((c) => ({ ...c, [key]: e.target.value }));
  const fieldError = (key: keyof DomainContactInput) => (errors[key] ? t(`form.errors.${errors[key]}`) : undefined);

  const pay = () => {
    setError(null);
    setLowBalance(false);
    const found = domainContactErrors(contact);
    setErrors(found ?? {});
    if (found) return;
    if (!accepted) {
      setError(t("errors.agreement"));
      return;
    }
    startPay(async () => {
      const result = await buyDomainAction(storeId, {
        domain: option.domain,
        contact,
        acceptedAgreement: accepted,
        expectedPricePiastres: option.pricePiastres ?? 0,
      });
      if (result.ok) {
        const order = await getDomainOrderAction(storeId, result.orderId);
        onOrder(
          order ?? { id: result.orderId, domain: option.domain, status: "charged", pricePiastres: option.pricePiastres ?? 0, reason: null, createdAt: new Date().toISOString() },
        );
        return;
      }
      if (result.error === "insufficient_balance") setLowBalance(true);
      setError(t(`errors.${result.error}`));
    });
  };

  const input = (key: keyof DomainContactInput, extra: React.ComponentProps<"input"> = {}) => (
    <TextInput id={`dc-${key}`} value={contact[key] ?? ""} onChange={set(key)} dir="ltr" aria-invalid={Boolean(errors[key])} {...extra} />
  );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("checkout.title", { domain: option.domain })}
      footer={
        <>
          <SellerButton variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {t("checkout.cancel")}
          </SellerButton>
          <SellerButton variant="amber" onClick={pay} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {t("checkout.pay", { amount: option.pricePiastres === null ? "—" : formatPiastres(option.pricePiastres, locale) })}
          </SellerButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-2 rounded-2xl bg-(--s-tint) p-3.5 text-[13px]">
          <dt className="text-(--s-subtle)">{t("checkout.firstYear")}</dt>
          <dd className="text-end font-bold text-(--s-ink)">{option.pricePiastres === null ? "—" : formatPiastres(option.pricePiastres, locale)}</dd>
          <dt className="text-(--s-subtle)">{t("checkout.renewal")}</dt>
          <dd className="text-end font-bold text-(--s-ink)">{option.renewalPiastres === null ? "—" : formatPiastres(option.renewalPiastres, locale)}</dd>
        </dl>
        <Note>{t("checkout.whatHappens")}</Note>

        <h3 className="text-sm font-bold text-(--s-ink)">{t("form.title")}</h3>
        <p className="-mt-2 text-xs text-(--s-subtle)">{t("form.latinOnly")}</p>
        <FieldRow>
          <Field label={t("form.firstName")} htmlFor="dc-firstName" required error={fieldError("firstName")}>
            {input("firstName", { autoComplete: "given-name", maxLength: 60 })}
          </Field>
          <Field label={t("form.lastName")} htmlFor="dc-lastName" required error={fieldError("lastName")}>
            {input("lastName", { autoComplete: "family-name", maxLength: 60 })}
          </Field>
        </FieldRow>
        <Field
          label={t("form.company")}
          htmlFor="dc-companyName"
          hint={t("form.optional")}
          note={t("form.companyNote")}
          error={fieldError("companyName")}
        >
          {input("companyName", { autoComplete: "organization", maxLength: 100 })}
        </Field>
        <FieldRow>
          <Field label={t("form.email")} htmlFor="dc-email" required error={fieldError("email")} note={t("form.emailNote")}>
            {input("email", { type: "email", autoComplete: "email", maxLength: 120 })}
          </Field>
          <Field label={t("form.phone")} htmlFor="dc-phone" required error={fieldError("phone")}>
            {input("phone", { type: "tel", autoComplete: "tel", maxLength: 24 })}
          </Field>
        </FieldRow>
        <Field label={t("form.address1")} htmlFor="dc-address1" required error={fieldError("address1")}>
          {input("address1", { autoComplete: "address-line1", maxLength: 100 })}
        </Field>
        <Field label={t("form.address2")} htmlFor="dc-address2" hint={t("form.optional")} error={fieldError("address2")}>
          {input("address2", { autoComplete: "address-line2", maxLength: 100 })}
        </Field>
        <FieldRow>
          <Field label={t("form.city")} htmlFor="dc-city" required error={fieldError("city")}>
            {input("city", { autoComplete: "address-level2", maxLength: 60 })}
          </Field>
          <Field label={t("form.state")} htmlFor="dc-state" required error={fieldError("state")}>
            {input("state", { autoComplete: "address-level1", maxLength: 60 })}
          </Field>
        </FieldRow>
        <FieldRow>
          <Field label={t("form.zip")} htmlFor="dc-zip" required error={fieldError("zip")}>
            {input("zip", { autoComplete: "postal-code", maxLength: 16 })}
          </Field>
          <Field label={t("form.country")} htmlFor="dc-country" required error={fieldError("country")}>
            <NativeSelect id="dc-country" value={contact.country} onChange={set("country")}>
              {COUNTRIES.map((code) => (
                <option key={code} value={code}>
                  {regionNames.of(code) ?? code}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </FieldRow>

        <CheckRow
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          label={t.rich("checkout.agree", {
            agreement: (chunks) => (
              <a href={NAMECOM_REGISTRATION_AGREEMENT_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-(--s-link)">
                {chunks}
              </a>
            ),
            rights: (chunks) => (
              <a href={REGISTRANT_RIGHTS_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-(--s-link)">
                {chunks}
              </a>
            ),
          })}
          description={t("checkout.noRefund")}
        />

        {error && (
          <Note tone="danger">
            {error}
            {lowBalance && (
              <Link href="/wallet/top-up" className="ms-1.5 text-(--s-link)">
                {t("topUp")}
              </Link>
            )}
          </Note>
        )}
      </div>
    </Modal>
  );
}
