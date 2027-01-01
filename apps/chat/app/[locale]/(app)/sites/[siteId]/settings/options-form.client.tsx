"use client";

import { useTranslations } from "next-intl";
import { VISITOR_DAILY } from "@workspace/chat-agent/settings";
import { saveOptions, type OptionsInput } from "@/actions/site";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, Field, fieldClass, FieldRow, SelectInput, TextInput, Toggle } from "@/components/ui";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

const TONES = ["friendly", "formal"] as const;
const LIFT_MAX = 200;

/** "https://store.com/blog?x" or "blog" as the path the server takes. */
const toPath = (line: string) => `/${line.trim().replace(/^https?:\/\/[^/]+/i, "").replace(/[?#].*$/, "").replace(/^\/+/, "")}`;

export function OptionsForm({ siteId, options, canHideCredit }: { siteId: string; options: Required<OptionsInput>; canHideCredit: boolean }) {
  const t = useTranslations("manage.settings");
  const { pending, result, run } = useServerAction(saveOptions, { ok: false, error: "generic" });
  const submit = onSubmitFields((field) =>
    run(siteId, {
      tone: TONES.find((tone) => tone === field("tone")) ?? "friendly",
      whatsapp: field("whatsapp").replace(/[\s()-]/g, ""),
      dailyCap: field("dailyCap") ? Number(field("dailyCap")) : null,
      perVisitorDaily: Number(field("perVisitorDaily")),
      hiddenPaths: field("hiddenPaths").split("\n").filter((line) => line.trim()).map(toPath),
      lift: Number(field("lift")),
      can: { suggestProducts: field("suggestProducts") === "on", shareContact: field("shareContact") === "on" },
      ...(canHideCredit && { showCredit: field("showCredit") === "on" }),
    }),
  );
  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <FieldRow>
        <Field label={t("whatsapp")} htmlFor="whatsapp" note={t("whatsappNote")}>
          <TextInput id="whatsapp" name="whatsapp" type="tel" dir="ltr" defaultValue={options.whatsapp} placeholder="+201001234567" maxLength={24} />
        </Field>
        <Field label={t("tone")} htmlFor="tone">
          <SelectInput id="tone" name="tone" defaultValue={options.tone}>
            {TONES.map((tone) => (
              <option key={tone} value={tone}>
                {t(tone)}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label={t("dailyCap")} htmlFor="dailyCap" note={t("dailyCapNote")}>
          <TextInput id="dailyCap" name="dailyCap" type="number" min={1} max={100_000} defaultValue={options.dailyCap ?? ""} />
        </Field>
        <Field label={t("perVisitor")} htmlFor="perVisitorDaily">
          <TextInput id="perVisitorDaily" name="perVisitorDaily" type="number" min={VISITOR_DAILY.min} max={VISITOR_DAILY.max} defaultValue={options.perVisitorDaily} required />
        </Field>
        <Field label={t("hiddenPaths")} htmlFor="hiddenPaths" note={t("hiddenPathsNote")}>
          <textarea id="hiddenPaths" name="hiddenPaths" dir="ltr" rows={3} defaultValue={options.hiddenPaths.join("\n")} placeholder="/blog" className={`${fieldClass} h-auto py-2.5`} />
        </Field>
        <Field label={t("lift")} htmlFor="lift" note={t("liftNote")}>
          <TextInput id="lift" name="lift" type="number" min={0} max={LIFT_MAX} defaultValue={options.lift} required />
        </Field>
      </FieldRow>
      <div className="flex flex-col gap-1">
        <Toggle name="suggestProducts" defaultChecked={options.can.suggestProducts} label={t("suggestProducts")} />
        <Toggle name="shareContact" defaultChecked={options.can.shareContact} label={t("shareContact")} />
        <Toggle name="showCredit" defaultChecked={options.showCredit || !canHideCredit} disabled={!canHideCredit} label={t("credit")} />
      </div>
      {result && !result.ok && <SetupErrorNote error={result.error} />}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {t("save")}
        </Button>
        <span role="status" className="text-[13px] font-semibold text-success">
          {result?.ok && !pending && t("saved")}
        </span>
      </div>
    </form>
  );
}
