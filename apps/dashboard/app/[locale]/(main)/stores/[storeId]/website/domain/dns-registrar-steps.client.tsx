"use client";

import { useTranslations } from "next-intl";
import { ListOrdered } from "lucide-react";
import { DNS_HOST_CAPABILITIES, type DnsHostChoice, type DnsHostId } from "@workspace/lib/storefront/custom-domain-registrar.lib";
import { Chip, Chips, Toggle } from "@/components/seller-ui";
import { REGISTRAR_GUIDES, type RegistrarGuide } from "./domain-dns.lib";

/** Latin text (menu and field names, records) inside Arabic copy. */
export function latin(text: React.ReactNode) {
  return (
    <bdi dir="ltr" className="font-montserrat font-semibold text-(--s-text)">
      {text}
    </bdi>
  );
}

/**
 * "Where do you manage your domain's DNS?" (2026-12-02). The choice decides
 * which records the page shows; a host whose ALIAS support we don't know gets
 * the seller's own "it supports ALIAS/ANAME" switch.
 */
export function DnsHostPicker({
  value,
  onChange,
  disabled,
}: {
  value: DnsHostChoice | null;
  onChange: (choice: DnsHostChoice) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("settings.customDomain.guide");
  const unknown = value ? DNS_HOST_CAPABILITIES[value.id].apexAlias === "unknown" : false;
  const pick = (id: DnsHostId) => onChange({ id, alias: id === value?.id ? value.alias : false });

  return (
    <section aria-labelledby="dns-host-title" className="flex flex-col gap-2 rounded-2xl bg-(--s-tint) p-3.5">
      <h3 id="dns-host-title" className="text-sm font-bold text-(--s-ink)">
        {t("label")}
      </h3>
      <p className="text-pretty text-xs text-(--s-faint)">{t("hint")}</p>
      <Chips role="group" aria-labelledby="dns-host-title">
        {REGISTRAR_GUIDES.map((g) => (
          <Chip key={g.id} pressed={g.id === value?.id} onClick={() => pick(g.id)} disabled={disabled}>
            {g.id === "other" ? t("other") : <bdi dir="ltr">{g.label}</bdi>}
          </Chip>
        ))}
      </Chips>
      {value && unknown && (
        <Toggle
          checked={value.alias}
          onCheckedChange={(alias) => onChange({ id: value.id, alias })}
          disabled={disabled}
          label={t.rich("aliasSwitch", { l: (chunks) => latin(chunks) })}
        />
      )}
    </section>
  );
}

/** Short steps for adding one record at the chosen DNS host (owner, 2026-11-10). */
export function DnsRegistrarSteps({ guide }: { guide: RegistrarGuide }) {
  const t = useTranslations("settings.customDomain.guide");
  return (
    <section aria-labelledby="dns-guide-title" className="flex flex-col gap-2.5 rounded-2xl bg-(--s-tint) p-3.5">
      <h3 id="dns-guide-title" className="flex items-center gap-2 text-sm font-bold text-(--s-ink)">
        <ListOrdered className="size-4 text-(--s-primary)" aria-hidden />
        {t("title")}
      </h3>
      <ol className="flex flex-col gap-2" aria-live="polite">
        {guide.steps.map((step, i) => (
          <li key={step} className="flex items-start gap-2.5 text-[12.5px] leading-[1.7] text-(--s-muted)">
            <span className="grid size-6 shrink-0 place-items-center rounded-full border border-(--s-field) bg-(--s-surface) font-montserrat text-xs font-bold text-(--s-ink)">
              {i + 1}
            </span>
            <span className="min-w-0 text-pretty">
              {t.rich(`steps.${step}`, {
                l: (chunks) => latin(chunks),
                registrar: guide.label,
                menu: guide.menu ?? "",
                nameField: guide.fields.name,
                valueField: guide.fields.value,
              })}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
