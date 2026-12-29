"use client";

import { useTranslations } from "next-intl";
import { Store, Truck } from "lucide-react";
import { Card, CardContent, CardTitle } from "@workspace/ui/components/card";
import { RadioGroup, RadioGroupItem } from "@workspace/ui/components/radio-group";
import type { DeliveryMethod, PickupPlace } from "@workspace/lib/stores/fulfillment-options";

const CHOICE =
  "flex cursor-pointer items-start gap-3 rounded-xl border-2 border-gray-200 p-3.5 text-xs md:text-sm transition-colors hover:bg-gray-50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5";

/** Store websites (F-194): delivered or collected, then which of the store's places. Hidden when there is nothing to choose or read. */
export function FulfillmentChoice({
  methods,
  method,
  onMethodChange,
  places,
  placeId,
  onPlaceChange,
}: {
  methods: DeliveryMethod[];
  method: DeliveryMethod;
  onMethodChange: (method: DeliveryMethod) => void;
  places: PickupPlace[];
  placeId: string;
  onPlaceChange: (id: string) => void;
}) {
  const t = useTranslations("checkout.fulfillment");
  return (
    <Card className="gap-0 overflow-hidden rounded-xl border border-gray-200 p-0 md:rounded-2xl">
      <div className="border-b border-gray-200 bg-linear-to-r from-gray-50 to-gray-100 px-4 py-3 md:px-6 md:py-5">
        <CardTitle className="flex items-center gap-2 text-sm font-bold text-gray-900 md:text-xl">
          <Truck className="size-4 md:size-5" aria-hidden />
          {t("title")}
        </CardTitle>
      </div>
      <CardContent className="grid gap-4 p-4 md:p-6">
        {methods.length > 1 && (
          <RadioGroup aria-label={t("title")} value={method} onValueChange={(value) => onMethodChange(value as DeliveryMethod)} className="grid gap-2 sm:grid-cols-2">
            {methods.map((option) => (
              <label key={option} className={CHOICE}>
                <RadioGroupItem value={option} />
                <span className="min-w-0 flex-1 font-semibold">
                  {t(option)}
                  {option === "pickup" && <span className="block text-xs font-normal text-gray-600">{t("free")}</span>}
                </span>
                {option === "pickup" ? <Store className="size-4 shrink-0 text-gray-500" aria-hidden /> : <Truck className="size-4 shrink-0 text-gray-500" aria-hidden />}
              </label>
            ))}
          </RadioGroup>
        )}
        {method === "pickup" && (
          <div className="grid gap-2">
            <p className="text-xs font-semibold text-gray-700 md:text-sm">{t("places")}</p>
            <RadioGroup aria-label={t("places")} value={placeId} onValueChange={onPlaceChange} className="grid gap-2">
              {places.map((place) => (
                <label key={place.id} className={CHOICE}>
                  <RadioGroupItem value={place.id} />
                  {/* The seller's own words, in either language. */}
                  <span dir="auto" className="min-w-0 flex-1 break-words">
                    <span className="block font-semibold">{place.name}</span>
                    <span className="block text-xs text-gray-600">{place.address}</span>
                    {place.note && <span className="block text-xs text-gray-600">{place.note}</span>}
                  </span>
                </label>
              ))}
            </RadioGroup>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
