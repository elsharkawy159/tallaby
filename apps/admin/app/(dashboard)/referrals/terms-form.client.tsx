"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";
import {
  DEFAULT_PARTNER_TERMS,
  PARTNER_MONTHS_MAX,
  PARTNER_PERCENT_MAX,
  PARTNER_TERMS_NOTE_MAX,
  PARTNER_TERMS_NOTE_MIN,
  type PartnerTerms,
  type TermsAppliesTo,
} from "@workspace/lib/partners";
import type { TermsPreview } from "@workspace/lib/admin/server";
import { commissionPiastres, fromPiastres } from "@workspace/lib/referrals";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@workspace/ui/components/radio-group";
import { Textarea } from "@workspace/ui/components/textarea";
import { money, number as formatNumber } from "@/components/admin-ui";
import { previewPartnerTermsAction, setPartnerTermsAction } from "./referrals.server";
import { previewLines, termsText, wholeNumber } from "./terms.lib";

const EXAMPLE_PAYMENT = "500.00";
const RECEIVERS: { value: TermsAppliesTo; label: string; hint: string }[] = [
  { value: "new", label: "New merchants only", hint: "Merchants who sign up from now on. The current ones keep what they have." },
  { value: "all", label: "Current merchants too", hint: "Also the current ones, for what they pay from now on. Months still count from their sign-up." },
];

/** A partner's own percentage and months. Nothing is saved before the admin sees which merchants it touches. */
export function PartnerTermsForm({ partnerId, name, terms }: { partnerId: string; name: string; terms: PartnerTerms }) {
  const router = useRouter();
  const id = useId();
  const [percentText, setPercentText] = useState(String(terms.percent));
  const [monthsText, setMonthsText] = useState(String(terms.months));
  const [appliesTo, setAppliesTo] = useState<TermsAppliesTo>("new");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<TermsPreview | null>(null);
  const [rewardBoth, setRewardBoth] = useState(false);
  const [pending, startTransition] = useTransition();
  /** Names this form until it is saved, so sending it twice saves it once. */
  const formId = useRef<string | null>(null);

  const percent = wholeNumber(percentText, PARTNER_PERCENT_MAX);
  const months = wholeNumber(monthsText, PARTNER_MONTHS_MAX);
  const isDefault = percent === DEFAULT_PARTNER_TERMS.percent && months === DEFAULT_PARTNER_TERMS.months;
  const ready = percent !== null && months !== null && note.trim().length >= PARTNER_TERMS_NOTE_MIN;

  const look = async () => {
    const result = await previewPartnerTermsAction({ partnerId, percent, months, appliesTo });
    if (result.success) {
      setPreview(result.preview);
      setRewardBoth(false);
    } else toast.error(result.error);
  };
  const review = () => startTransition(look);
  const save = () =>
    startTransition(async () => {
      formId.current ??= crypto.randomUUID();
      const result = await setPartnerTermsAction({ id: formId.current, partnerId, percent, months, appliesTo, note, rewardBoth: rewardBoth && preview ? preview.rewardsBoth : 0 });
      if (!result.success) {
        toast.error(result.error);
        // What the admin saw may be old: the merchants are counted again.
        await look();
        return;
      }
      toast.success(result.message);
      formId.current = null;
      setPreview(null);
      setNote("");
      setAppliesTo("new");
      router.refresh();
    });

  const number = (field: "percent" | "months", label: string, value: string, valid: boolean, max: number, onChange: (value: string) => void) => (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-${field}`}>{label}</Label>
      <Input
        id={`${id}-${field}`}
        inputMode="numeric"
        autoComplete="off"
        maxLength={3}
        value={value}
        disabled={pending}
        aria-invalid={!valid}
        aria-describedby={`${id}-${field}-hint`}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-${field}-hint`} className={valid ? "text-xs text-muted-foreground" : "text-xs text-destructive-foreground"}>
        A whole number from 1 to {max}.
      </p>
    </div>
  );

  return (
    <form
      className="max-w-xl space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !pending) review();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        {number("percent", "Percentage", percentText, percent !== null, PARTNER_PERCENT_MAX, setPercentText)}
        {number("months", "Months", monthsText, months !== null, PARTNER_MONTHS_MAX, setMonthsText)}
      </div>
      <p className="text-[13px] text-muted-foreground" aria-live="polite">
        {percent === null ? "—" : `A payment of ${money(EXAMPLE_PAYMENT)} earns ${money(fromPiastres(commissionPiastres(EXAMPLE_PAYMENT, percent)))}.`}
      </p>
      <RadioGroup value={appliesTo} onValueChange={(value) => setAppliesTo(value as TermsAppliesTo)} disabled={pending} aria-label="For whom">
        {RECEIVERS.map(({ value, label, hint }) => (
          <div key={value} className="flex items-start gap-2.5">
            <RadioGroupItem id={`${id}-${value}`} value={value} className="mt-0.5" aria-describedby={`${id}-${value}-hint`} />
            <div className="min-w-0 space-y-1">
              <Label htmlFor={`${id}-${value}`}>{label}</Label>
              <p id={`${id}-${value}-hint`} className="text-[13px] text-muted-foreground">
                {hint}
              </p>
            </div>
          </div>
        ))}
      </RadioGroup>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-note`}>Note</Label>
        <Textarea
          id={`${id}-note`}
          dir="auto"
          rows={2}
          maxLength={PARTNER_TERMS_NOTE_MAX}
          value={note}
          disabled={pending}
          placeholder="For example: agreed by phone on 5 January"
          aria-describedby={`${id}-note-hint`}
          onChange={(event) => setNote(event.target.value)}
        />
        <p id={`${id}-note-hint`} className="text-xs text-muted-foreground">
          Why it changes. Only admins see it.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!ready || pending}>
          {pending && !preview && <LoaderCircle className="animate-spin" aria-hidden />}
          Review and save
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isDefault || pending}
          onClick={() => {
            setPercentText(String(DEFAULT_PARTNER_TERMS.percent));
            setMonthsText(String(DEFAULT_PARTNER_TERMS.months));
          }}
        >
          Back to the default
        </Button>
      </div>

      <Dialog open={preview !== null} onOpenChange={(open) => !open && !pending && setPreview(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="leading-snug">
              Change the commission of <bdi>{name}</bdi>?
            </DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2">
                {percent !== null && months !== null && <p className="font-medium text-foreground">{termsText({ percent, months })}</p>}
                {preview && previewLines(appliesTo, preview).map((line) => <p key={line}>{line}</p>)}
                <p>Commissions already earned stay as they are. The partner is told the new terms, not the note.</p>
              </div>
            </DialogDescription>
          </DialogHeader>
          {preview !== null && preview.rewardsBoth > 0 && (
            <div className="space-y-2">
              <p id={`${id}-both-why`} className="text-[13px] text-muted-foreground">
                {preview.rewardsBoth === 1
                  ? "An employee was already credited for 1 merchant this partner would earn from again."
                  : `Employees were already credited for ${formatNumber(preview.rewardsBoth)} merchants this partner would earn from again.`}
              </p>
              <div className="flex items-start gap-2.5">
                <Checkbox id={`${id}-both`} className="mt-0.5" checked={rewardBoth} disabled={pending} aria-describedby={`${id}-both-why`} onCheckedChange={(checked) => setRewardBoth(checked === true)} />
                <Label htmlFor={`${id}-both`} className="leading-5">
                  {preview.rewardsBoth === 1 ? "Reward both for this merchant" : `Reward both for these ${formatNumber(preview.rewardsBoth)} merchants`}
                </Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={save} disabled={pending || (preview !== null && preview.rewardsBoth > 0 && !rewardBoth)}>
              {pending && <LoaderCircle className="animate-spin" aria-hidden />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
