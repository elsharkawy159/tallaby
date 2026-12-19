"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Globe, Link2, X } from "lucide-react";
import { MEDIA_BUYER_FORM_LINK_KEYS, MEDIA_BUYER_LINK_KEYS, normalizeMediaBuyerLink } from "@workspace/lib/media-buyers";
import type { MediaBuyerLinkKey } from "@workspace/lib/media-buyers";
import { getSocialPlatform } from "@workspace/store-sections/social";
import { SocialIcon } from "@workspace/store-sections/social-icon";
import { cn } from "@workspace/ui/lib/utils";
import { TextInput } from "@/components/marketing/site/field";

type Look = { label: string; color: string; ink: string; icon: React.ReactNode };

/**
 * The links of the media buyer form, built like the seller dashboard's social
 * links: a row of round brand chips (tap one to add that link), then one row
 * per added link with its brand icon, an input and a check. The platforms and
 * their rules are the shared ones (`@workspace/store-sections/social`); the
 * portfolio website is the one extra.
 */
export function MediaBuyerLinks({
  values,
  onChange,
}: {
  values: Record<MediaBuyerLinkKey, string>;
  onChange: (key: MediaBuyerLinkKey, value: string) => void;
}) {
  const t = useTranslations("mediaBuyers.panel");
  const locale = useLocale() === "en" ? "en" : "ar";
  const inputs = React.useRef(new Map<MediaBuyerLinkKey, HTMLInputElement>());
  // A link is on when it has a value or the buyer added it. A saved link of a key the form no longer offers still shows.
  const [added, setAdded] = React.useState<MediaBuyerLinkKey[]>([]);
  const active = (key: MediaBuyerLinkKey) => Boolean(values[key]?.trim()) || added.includes(key);

  const look = (key: MediaBuyerLinkKey): Look => {
    const platform = getSocialPlatform(key);
    if (platform) {
      return {
        label: platform.label[locale],
        color: platform.color,
        ink: key === "snapchat" ? "#000" : "#fff",
        icon: <SocialIcon platform={key} className="size-[18px]" />,
      };
    }
    return {
      label: t(`links.${key}`),
      color: "#0d3743",
      ink: "#fff",
      icon: key === "website" ? <Globe aria-hidden className="size-[18px]" /> : <Link2 aria-hidden className="size-[18px]" />,
    };
  };
  const placeholder = (key: MediaBuyerLinkKey) =>
    key === "whatsapp" ? t("links.whatsappPlaceholder") : key === "website" || key === "other" ? "https://" : (getSocialPlatform(key)?.placeholder ?? "https://");

  const activate = (key: MediaBuyerLinkKey) => {
    if (!active(key)) setAdded((current) => [...current, key]);
    requestAnimationFrame(() => inputs.current.get(key)?.focus());
  };
  const remove = (key: MediaBuyerLinkKey) => {
    setAdded((current) => current.filter((item) => item !== key));
    onChange(key, "");
  };

  const rows = MEDIA_BUYER_LINK_KEYS.filter(active);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("fields.links")}>
        {MEDIA_BUYER_FORM_LINK_KEYS.map((key) => {
          const { label, color, ink, icon } = look(key);
          const on = active(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              aria-label={label}
              title={label}
              onClick={() => activate(key)}
              className={cn(
                "grid size-10 cursor-pointer place-items-center rounded-full border transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-brand",
                on ? "border-transparent" : "border-line-strong bg-surface text-slate-ink hover:border-ink-900 hover:text-ink-900",
              )}
              style={on ? { background: color, color: ink } : undefined}
            >
              {icon}
            </button>
          );
        })}
      </div>

      {rows.length > 0 ? (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {rows.map((key) => {
            const { label, color, ink, icon } = look(key);
            const value = values[key] ?? "";
            const bad = Boolean(value.trim()) && !normalizeMediaBuyerLink(key, value);
            return (
              <li key={key} className="grid gap-1">
                <div className="flex items-center gap-2">
                  <span aria-hidden className="grid size-[42px] flex-none place-items-center rounded-full" style={{ background: color, color: ink }}>
                    {icon}
                  </span>
                  <TextInput
                    ref={(el) => {
                      if (el) inputs.current.set(key, el);
                      else inputs.current.delete(key);
                    }}
                    id={`mb-link-${key}`}
                    dir="ltr"
                    inputMode={key === "whatsapp" ? "text" : "url"}
                    maxLength={300}
                    placeholder={placeholder(key)}
                    value={value}
                    aria-label={label}
                    aria-invalid={bad || undefined}
                    className={cn("h-[42px] min-w-0 flex-1 rtl:text-end", bad && "border-danger")}
                    onChange={(event) => onChange(key, event.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={t("links.remove", { platform: label })}
                    onClick={() => remove(key)}
                    className="grid size-[42px] flex-none cursor-pointer place-items-center rounded-full text-slate-ink hover:bg-tint hover:text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-brand"
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </div>
                {bad ? (
                  <p role="alert" className="m-0 text-sm font-semibold text-danger">
                    {t(key === "whatsapp" ? "links.invalidWhatsapp" : "links.invalid", { platform: label })}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
