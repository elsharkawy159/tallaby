"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Textarea } from "@workspace/ui/components/textarea";
import type { TalentCategory } from "@workspace/lib/freelancers";
import { saveCategoryAction, saveSettingsAction } from "./freelancers.server";

/* Admin › Freelancers › Categories and Settings (ROADMAP.md F-189b, 0227). */

/** Runs a save, says how it went and shows the new state. */
function useSave(onSaved?: () => void) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const save = (run: () => ReturnType<typeof saveSettingsAction>) =>
    startTransition(async () => {
      const result = await run();
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      onSaved?.();
      router.refresh();
    });
  return { pending, save };
}

const SELECT = "h-9 w-full rounded-md border bg-background px-3 text-sm";

/** Adds a category (`category` null) or changes one. */
export function CategoryEditor({ category, parents, nextPosition }: { category: TalentCategory | null; parents: TalentCategory[]; nextPosition: number }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const { pending, save } = useSave(() => setOpen(false));
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    save(() =>
      saveCategoryAction(category?.key ?? null, {
        nameEn: text("nameEn"),
        nameAr: text("nameAr"),
        parentKey: text("parentKey"),
        position: Number(text("position")),
        isActive: data.has("isActive"),
      }),
    );
  };
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button size="sm" variant={category ? "outline" : "default"} aria-label={category ? `Edit ${category.nameEn}` : undefined}>
          {category ? "Edit" : "Add a category"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{category ? `Edit ${category.nameEn}` : "Add a category"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}en`}>English name</Label>
            <Input id={`${id}en`} name="nameEn" required minLength={2} maxLength={60} defaultValue={category?.nameEn} />
            {!category && <p className="text-xs text-muted-foreground">The page address is made from it once and never changes.</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}ar`}>Arabic name</Label>
            <Input id={`${id}ar`} name="nameAr" dir="rtl" required minLength={2} maxLength={60} defaultValue={category?.nameAr} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}parent`}>Inside</Label>
              <select id={`${id}parent`} name="parentKey" defaultValue={category?.parentKey ?? ""} className={SELECT}>
                <option value="">Main category</option>
                {parents.map((parent) => (
                  <option key={parent.key} value={parent.key}>
                    {parent.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}position`}>Order</Label>
              <Input id={`${id}position`} name="position" type="number" required min={0} max={999} defaultValue={nextPosition} />
            </div>
          </div>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input type="checkbox" name="isActive" defaultChecked={category?.isActive ?? true} className="size-4" />
            Freelancers can pick it
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Bounds are the 0227 and 0229 CHECK constraints. */
const LIMITS = [
  { name: "maxServices", label: "Services per freelancer", min: 1, max: 20, note: "A lower number removes nothing. Freelancers above it just can't add more." },
  { name: "maxProposalsPerDay", label: "Proposals per freelancer in 24 hours", min: 1, max: 100, note: "Withdrawn ones count too." },
  { name: "maxOpenJobs", label: "Open jobs per client", min: 1, max: 50, note: "A lower number closes nothing." },
  { name: "maxBlockedPerDay", label: "Refused texts in 24 hours before a pause", min: 2, max: 50, note: "Reaching it stops the person posting and sending for 24 hours. You can end the pause in Refused texts." },
] as const;

export function SettingsForm({ limits, blockedWords }: { limits: Record<(typeof LIMITS)[number]["name"], number>; /** One per line. */ blockedWords: string }) {
  const id = useId();
  const { pending, save } = useSave();
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const limit = (name: keyof typeof limits) => Number(data.get(name));
    save(() =>
      saveSettingsAction({
        maxServices: limit("maxServices"),
        maxProposalsPerDay: limit("maxProposalsPerDay"),
        maxOpenJobs: limit("maxOpenJobs"),
        maxBlockedPerDay: limit("maxBlockedPerDay"),
        blockedWords: String(data.get("blockedWords") ?? ""),
      }),
    );
  };
  return (
    <form onSubmit={submit} className="max-w-xl space-y-5">
      {LIMITS.map(({ name, label, min, max, note }) => (
        <div key={name} className="space-y-1.5">
          <Label htmlFor={`${id}${name}`}>{label}</Label>
          <Input id={`${id}${name}`} name={name} type="number" required min={min} max={max} defaultValue={limits[name]} className="w-28" />
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
      ))}
      <div className="space-y-1.5">
        <Label htmlFor={`${id}words`}>More blocked words</Label>
        <Textarea id={`${id}words`} name="blockedWords" dir="auto" rows={8} defaultValue={blockedWords} />
        <p className="text-xs text-muted-foreground">One word or phrase per line. Common insults, phone numbers, emails and links are already blocked. This applies to new saves, not to what is already there.</p>
      </div>
      <Button type="submit" disabled={pending}>
        Save
      </Button>
    </form>
  );
}
