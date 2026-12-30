"use client";

import { useTranslations } from "next-intl";
import { Palette } from "lucide-react";
import { EMAIL_FONTS, EMAIL_FOOTER_NOTE_MAX, hasLink, type EmailDesign, type EmailStyle } from "@workspace/lib/email-campaigns";
import { Chip, Field, SectionCard, Segmented, TextArea, Toggle } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";

type ColorKey = "headerColor" | "buttonColor" | "backgroundColor";
/** `start`: where the seller's own colour begins, neutral on purpose. */
const COLORS: { key: ColorKey; start: string }[] = [
  { key: "headerColor", start: "#1f2937" },
  { key: "buttonColor", start: "#1f2937" },
  { key: "backgroundColor", start: "#f5f5f4" },
];

/** The email's colours and font (the store's own until changed), and its footer. */
export function EmailLookCard({ storeId, design, disabled, onChange }: { storeId: string; design: EmailDesign; disabled: boolean; onChange: (design: EmailDesign) => void }) {
  const t = useTranslations("emailCampaigns");
  const setStyle = (patch: Partial<EmailStyle>) => onChange({ ...design, style: { ...design.style, ...patch } });
  const setFooter = (patch: Partial<EmailDesign["footer"]>) => onChange({ ...design, footer: { ...design.footer, ...patch } });
  const badNote = hasLink(design.footer.note);

  return (
    <SectionCard icon={Palette} title={t("editor.look.title")} description={t("editor.look.description")}>
      <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {COLORS.map(({ key, start }) => {
            const value = design.style[key];
            return (
              <Field key={key} label={t(`editor.look.${key}`)}>
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t(`editor.look.${key}`)}>
                  <Chip pressed={value === null} onClick={() => setStyle({ [key]: null })}>
                    {t("editor.look.storeColor")}
                  </Chip>
                  <Chip pressed={value !== null} onClick={() => value === null && setStyle({ [key]: start })}>
                    {t("editor.look.ownColor")}
                  </Chip>
                  {value !== null && (
                    <input
                      type="color"
                      aria-label={t(`editor.look.${key}`)}
                      value={value}
                      onChange={(e) => setStyle({ [key]: e.target.value })}
                      className="h-(--s-h-md) w-12 shrink-0 cursor-pointer rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) p-1 disabled:cursor-not-allowed"
                    />
                  )}
                </div>
              </Field>
            );
          })}
        </div>
        <Field label={t("editor.look.font")}>
          <Segmented
            className="self-start"
            label={t("editor.look.font")}
            value={design.style.font}
            onChange={(font) => setStyle({ font })}
            options={EMAIL_FONTS.map((font) => ({ value: font, label: t(`editor.look.fonts.${font}`) }))}
          />
        </Field>
        <Field label={t("editor.footer.note")} htmlFor="email-footer-note" note={t("editor.footer.noteHint")} error={badNote ? t("errors.bodyLink") : undefined}>
          <TextArea id="email-footer-note" rows={2} className="min-h-16" value={design.footer.note} maxLength={EMAIL_FOOTER_NOTE_MAX} aria-invalid={badNote} onChange={(e) => setFooter({ note: e.target.value })} />
        </Field>
        <Toggle id="email-footer-contact" label={t("editor.footer.contact")} checked={design.footer.showContact} onCheckedChange={(showContact) => setFooter({ showContact })} />
        <Toggle id="email-footer-address" label={t("editor.footer.address")} checked={design.footer.showAddress} onCheckedChange={(showAddress) => setFooter({ showAddress })} />
        <p className="text-xs text-(--s-faint)">
          {t("editor.footer.source")}{" "}
          <Link href={`/stores/${storeId}/settings`} className="font-bold text-(--s-primary) underline underline-offset-2">
            {t("editor.footer.open")}
          </Link>
        </p>
      </fieldset>
    </SectionCard>
  );
}
