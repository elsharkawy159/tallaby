"use client";

import { useId, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import type { ANIMATION_DEFAULTS, SHELL_ANIMATIONS, SectionShellStyle } from "@workspace/store-sections/render";
import { Button } from "@workspace/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";

/** Every motion a seller can pick: a section's animation, the site default and a section's scroll effect. */
export type MotionChoice =
  | (typeof SHELL_ANIMATIONS)[number]
  | (typeof ANIMATION_DEFAULTS)[number]
  | NonNullable<SectionShellStyle["scrollEffect"]>;

/** What moves in a preview: a row of cards, a line of words, or (the rest) a photo beside two lines of text. */
const CARDS: ReadonlySet<MotionChoice> = new Set(["stagger", "horizontal"]);

/** A tiny page that plays the motion on a loop. CSS only (`.ed-motion` in editor-chrome.css), still under reduced motion. */
function MotionPreview({ motion }: { motion: MotionChoice }) {
  const kind = CARDS.has(motion) ? "cards" : motion === "words" ? "words" : "scene";
  const parts = kind === "scene" ? 3 : kind === "cards" ? 4 : 5;
  return (
    <span aria-hidden className="ed-motion" data-motion={motion} data-kind={kind}>
      {Array.from({ length: parts }, (_, i) => (
        <i key={i} />
      ))}
      {motion === "inherit" && <Globe className="absolute inset-0 m-auto size-4 text-foreground" />}
    </span>
  );
}

/**
 * Picks a motion from small moving previews (F-191): a button with the current
 * choice, opening a grid of radios. A click picks and closes; the arrow keys
 * pick and keep the grid open.
 */
export function MotionPicker<T extends MotionChoice>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-1">
      <p id={`${id}-label`} className="text-xs font-medium">
        {label}
      </p>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" disabled={disabled} aria-labelledby={`${id}-label ${id}-value`} className="w-full justify-between font-normal">
            <span id={`${id}-value`} className="truncate">
              {options.find((option) => option.value === value)?.label}
            </span>
            <ChevronDown aria-hidden className="size-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-labelledby={`${id}-label`}
          className="max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) min-w-64 overflow-y-auto p-2"
        >
          <div role="radiogroup" aria-labelledby={`${id}-label`} className="grid grid-cols-2 gap-2">
            {options.map((option) => (
              <label
                key={option.value}
                className="relative flex cursor-pointer flex-col gap-1.5 rounded-lg border p-1.5 text-xs transition-colors hover:border-foreground/40 has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <input
                  type="radio"
                  name={id}
                  className="peer sr-only"
                  checked={option.value === value}
                  onChange={() => onChange(option.value)}
                  // A real click closes the grid, also on the current choice; the arrow keys' synthetic one (detail 0) does not.
                  onClick={(event) => event.detail > 0 && setOpen(false)}
                />
                <MotionPreview motion={option.value} />
                <span className="px-0.5 leading-tight">{option.label}</span>
                <Check aria-hidden className="absolute end-2.5 top-2.5 hidden size-4 rounded-full bg-primary p-0.5 text-primary-foreground peer-checked:block" />
              </label>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
