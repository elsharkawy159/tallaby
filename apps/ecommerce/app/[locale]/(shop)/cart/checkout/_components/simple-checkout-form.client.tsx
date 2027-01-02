"use client";

import { Fragment, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Check, LoaderCircle, LocateFixed, MapPin, Pencil, Plus, User } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardTitle } from "@workspace/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { CHECKOUT_ADDRESS_MAX, savedAddressLine } from "@workspace/lib/shipping/checkout-address";
import { childrenOf, EGYPT, getPlace } from "@workspace/lib/places";
import { EGYPT_GOVERNORATES, getGovernorateLabel } from "@workspace/lib/shipping/governorate";
import type { CheckoutFormItem } from "@workspace/lib/stores/checkout-form";
import { cn } from "@workspace/ui/lib/utils";
import { OrderEmailField, type OrderEmailFieldProps } from "./order-email-field.client";
import { withStoreFieldHint } from "./store-answer-field.client";
import type { SavedCheckoutAddress, useCheckoutAddress } from "./use-checkout-address.client";

/** Only for stores that take numbers from any country: the list of codes isn't loaded elsewhere. */
const PhoneCodeInput = dynamic(() => import("./phone-code-input.client"), { ssr: false, loading: () => <span className="h-9" /> });

/** Not asked when nothing is delivered. */
const PLACE_FIELDS: readonly string[] = ["country", "governorate", "area", "address"];

/** The fields in their order; a governorate and its area side by side when they follow each other. */
function toRows(items: CheckoutFormItem[]): CheckoutFormItem[][] {
  const rows: CheckoutFormItem[][] = [];
  for (const item of items) {
    const last = rows.at(-1);
    if (item.key === "area" && last?.length === 1 && last[0]!.key === "governorate") last.push(item);
    else rows.push([item]);
  }
  return rows;
}

/**
 * The checkout's one form (ROADMAP.md F-64): name, mobile, country, one line of
 * address with a location button. In Egypt the customer picks the governorate,
 * then an area of it, which prices delivery. `items` are the fields to show in
 * the store's own order (F-194); `extraField` draws the ones that aren't part of
 * the address: the note and the seller's fields.
 */
export function SimpleCheckoutForm({
  address,
  saved,
  email,
  whatsappNote,
  items,
  extraField,
  contactOnly = false,
  askCountry = false,
  phoneHome = null,
}: {
  address: ReturnType<typeof useCheckoutAddress>;
  saved: SavedCheckoutAddress[];
  /** Null when the customer isn't asked for one. */
  email?: OrderEmailFieldProps | null;
  /** The store sends the order confirmation on WhatsApp (F-127): one line under the phone says so. */
  whatsappNote?: boolean;
  items: CheckoutFormItem[];
  extraField: (item: CheckoutFormItem) => ReactNode;
  /** The customer collects the order, or buys only digital products (F-108f): only who they are is asked. */
  contactOnly?: boolean;
  /** With `contactOnly`: the country too, for the phone. */
  askCountry?: boolean;
  /** The store takes numbers from any country; this one is chosen first. */
  phoneHome?: string | null;
}) {
  const t = useTranslations("checkout.simpleForm");
  const locale = useLocale();
  const [choosing, setChoosing] = useState(false);
  const { values, location } = address;
  const locating = location === "locating";
  const abroad = values.country !== EGYPT;
  const placeName = (key: string) => {
    const place = getPlace(key);
    return place ? (locale === "ar" ? place.nameAr : place.nameEn) : key;
  };
  const regions = abroad ? childrenOf(values.country) : [];
  const cities = values.regionKey ? childrenOf(values.regionKey) : [];
  const areas = !abroad && values.governorate ? childrenOf(`${EGYPT}/${values.governorate}`) : [];

  const rows = toRows(contactOnly ? items.filter((item) => !PLACE_FIELDS.includes(item.key) || (askCountry && item.key === "country")) : items);

  const fieldError = (field: "fullName" | "phone" | "address" | "governorate" | "area" | "region") =>
    address.errorFor(field) ? (
      <p role="alert" className="text-xs text-red-500">
        {field === "phone" && phoneHome
          ? t("errors.phoneAnyCountry")
          : field === "phone" && abroad
            ? t(values.country === "SA" ? "errors.phoneSaudi" : "errors.phoneInternational")
            : t(`errors.${field}`)}
      </p>
    ) : null;

  /** One field; null for a list with nothing to pick from. */
  const field = (item: CheckoutFormItem): ReactNode => {
    switch (item.key) {
      case "fullName":
        return (
          <div className="grid gap-1.5">
            <Label htmlFor="checkout-name">{t("fullName")}</Label>
            <Input
              id="checkout-name"
              autoComplete="name"
              maxLength={100}
              value={values.fullName}
              aria-invalid={address.errorFor("fullName") || undefined}
              onChange={(e) => address.setField("fullName", e.target.value)}
              onBlur={() => address.markTouched("fullName")}
            />
            {fieldError("fullName")}
          </div>
        );
      case "phone":
        return (
          <>
            <div className="grid gap-1.5">
              <Label htmlFor="checkout-phone">{t("phone")}</Label>
              {phoneHome ? (
                <PhoneCodeInput
                  id="checkout-phone"
                  home={phoneHome}
                  value={values.phone}
                  invalid={Boolean(address.errorFor("phone"))}
                  onChange={(value) => address.setField("phone", value)}
                  onBlur={() => address.markTouched("phone")}
                />
              ) : (
                <Input
                  id="checkout-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  maxLength={20}
                  placeholder={!abroad ? "01XXXXXXXXX" : values.country === "SA" ? "05XXXXXXXX" : "+XXXXXXXXXXX"}
                  className="text-start rtl:text-end"
                  value={values.phone}
                  aria-invalid={address.errorFor("phone") || undefined}
                  onChange={(e) => address.setField("phone", e.target.value)}
                  onBlur={() => address.markTouched("phone")}
                />
              )}
              {fieldError("phone")}
            </div>
            {whatsappNote && <p className="-mt-2 text-xs text-gray-600">{t("whatsappNote")}</p>}
          </>
        );
      case "email":
        return email ? <OrderEmailField {...email} /> : null;
      case "country":
        return (
          <div className="grid gap-1.5">
            <Label htmlFor="checkout-country">{t("country")}</Label>
            {/* The plain Egypt form, unless the store sells abroad (ROADMAP.md F-61e). */}
            {address.countries ? (
              <Select
                value={values.country}
                disabled={address.countries.options.length === 1}
                onValueChange={(value) => address.setField("country", value)}
              >
                <SelectTrigger id="checkout-country" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {address.countries.options.map((code) => (
                    <SelectItem key={code} value={code}>
                      {placeName(code)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input id="checkout-country" value={t("egypt")} readOnly aria-readonly className="bg-muted/40" />
            )}
          </div>
        );
      case "governorate":
        if (abroad && regions.length === 0) return null;
        return abroad ? (
          <div className="grid gap-1.5">
            <Label htmlFor="checkout-region">{t("region")}</Label>
            <Select value={values.regionKey} onValueChange={(value) => address.setField("regionKey", value)}>
              <SelectTrigger id="checkout-region" className="w-full">
                <SelectValue placeholder={t("regionPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {regions.map((region) => (
                  <SelectItem key={region.key} value={region.key}>
                    {placeName(region.key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldError("region")}
          </div>
        ) : (
          <div className="grid gap-1.5">
            <Label htmlFor="checkout-governorate">{t("governorate")}</Label>
            <Select value={values.governorate} onValueChange={(value) => address.setField("governorate", value)}>
              <SelectTrigger
                id="checkout-governorate"
                className="w-full"
                aria-invalid={address.errorFor("governorate") || undefined}
              >
                <SelectValue placeholder={t("governoratePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {EGYPT_GOVERNORATES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {getGovernorateLabel(code, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldError("governorate")}
          </div>
        );
      case "area":
        if ((abroad ? cities : areas).length === 0) return null;
        return abroad ? (
          <div className="grid gap-1.5">
            <Label htmlFor="checkout-city">{t("city")}</Label>
            <Select value={values.cityKey} onValueChange={(value) => address.setField("cityKey", value)}>
              <SelectTrigger id="checkout-city" className="w-full">
                <SelectValue placeholder={t("cityPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {cities.map((city) => (
                  <SelectItem key={city.key} value={city.key}>
                    {placeName(city.key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldError("area")}
          </div>
        ) : (
          <div className="grid gap-1.5">
            <Label htmlFor="checkout-area">{t("area")}</Label>
            <Select value={values.cityKey} onValueChange={(value) => address.setField("cityKey", value)}>
              <SelectTrigger id="checkout-area" className="w-full">
                <SelectValue placeholder={t("areaPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {areas.map((area) => (
                  <SelectItem key={area.key} value={area.key}>
                    {placeName(area.key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!values.cityKey && <p className="text-xs text-muted-foreground">{t("areaHint")}</p>}
            {fieldError("area")}
          </div>
        );
      case "address":
        return (
          <div className="grid gap-1.5">
            <Label htmlFor="checkout-address">{t("address")}</Label>
            <div className="relative">
              <Input
                id="checkout-address"
                autoComplete="street-address"
                // dir="auto" turns an empty field LTR, which puts the Arabic placeholder under
                // the locate button; follow the page until the shopper types.
                dir={values.address ? "auto" : undefined}
                maxLength={CHECKOUT_ADDRESS_MAX}
                placeholder={t(abroad ? "addressPlaceholderAbroad" : "addressPlaceholder")}
                className="pe-11"
                value={values.address}
                aria-invalid={address.errorFor("address") || undefined}
                onChange={(e) => address.setField("address", e.target.value)}
                onBlur={() => address.markTouched("address")}
              />
              <button
                type="button"
                onClick={address.detectLocation}
                disabled={locating}
                aria-label={t(locating ? "locating" : "useLocation")}
                title={t(locating ? "locating" : "useLocation")}
                className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-e-md text-primary outline-none hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait"
              >
                {locating ? (
                  <LoaderCircle className="size-5 animate-spin" aria-hidden />
                ) : (
                  <LocateFixed className="size-5" aria-hidden />
                )}
              </button>
            </div>
            {locating && (
              <p role="status" className="text-xs text-muted-foreground">
                {t("locating")}
              </p>
            )}
            {(location === "denied" || location === "failed") && (
              <p role="status" className="text-xs text-orange-600">
                {t(location === "denied" ? "locationDenied" : "locationFailed")}
              </p>
            )}
            {fieldError("address")}
          </div>
        );
      default:
        return extraField(item);
    }
  };

  return (
    <Card className="gap-0 overflow-hidden rounded-xl border border-gray-200 p-0 md:rounded-2xl">
      <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-linear-to-r from-gray-50 to-gray-100 px-4 py-3 md:px-6 md:py-5">
        <CardTitle className="flex items-center gap-2 text-sm font-bold text-gray-900 md:text-xl">
          {contactOnly ? <User className="size-4 md:size-5" aria-hidden /> : <MapPin className="size-4 md:size-5" aria-hidden />}
          {t(contactOnly ? "detailsTitle" : "title")}
        </CardTitle>
        {saved.length > 0 && !contactOnly && (
          <Button type="button" variant="outline" size="sm" onClick={() => setChoosing(true)}>
            <Pencil className="size-3.5" aria-hidden />
            {t("editAddress")}
          </Button>
        )}
      </div>

      <CardContent className="grid gap-4 p-4 md:p-6">
        {rows.map((row) => {
          const drawn = row.map((item) => ({ key: item.key, node: withStoreFieldHint(item, field(item)) })).filter(({ node }) => node);
          if (drawn.length === 0) return null;
          return row.length > 1 ? (
            <div key={row[0]!.key} className="grid gap-4 sm:grid-cols-2">
              {drawn.map(({ key, node }) => (
                <Fragment key={key}>{node}</Fragment>
              ))}
            </div>
          ) : (
            <Fragment key={row[0]!.key}>{drawn[0]!.node}</Fragment>
          );
        })}

        {address.saveFailed && (
          <p role="alert" className="text-xs text-red-500">
            {t("saveFailed")}
          </p>
        )}
      </CardContent>

      <Dialog open={choosing} onOpenChange={setChoosing}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("chooseAddress")}</DialogTitle>
          </DialogHeader>
          <ul className="grid gap-2">
            {saved.map((item) => {
              const selected = item.id === address.addressId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      address.selectSaved(item);
                      setChoosing(false);
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl border-2 p-3 text-start outline-none transition-colors hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-ring",
                      selected ? "border-primary bg-primary/5" : "border-gray-200",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {item.fullName}
                        {item.isDefault && (
                          <span className="ms-2 text-xs font-normal text-muted-foreground">{t("default")}</span>
                        )}
                      </span>
                      <span dir="ltr" className="block text-start text-xs text-muted-foreground rtl:text-end">
                        {item.phone}
                      </span>
                      <span dir="auto" className="mt-0.5 block text-xs text-gray-700">
                        {savedAddressLine(item)}
                      </span>
                    </span>
                    {selected && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              address.startNew();
              setChoosing(false);
            }}
          >
            <Plus className="size-4" aria-hidden />
            {t("newAddress")}
          </Button>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
