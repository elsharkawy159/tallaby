"use client";

import { useEffect, useRef } from "react";
import { ImagePlus } from "lucide-react";

import { cn } from "@workspace/ui/lib/utils";

/**
 * One private photo in a form: a box to tap or drop a photo on, then the photo
 * itself. The file input covers the box, so the keyboard works too. The photo
 * stays in the browser until the form sends it.
 */
export function PhotoSlot({
  file,
  onPick,
  labels,
  className,
  ...input
}: {
  file: File | undefined;
  onPick: (file: File) => void;
  labels: { pick: string; change: string; formats: string };
  className?: string;
  id: string;
  name: string;
  accept: string;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const image = usePreview(file);
  return (
    <div
      // Session recordings never show it.
      data-clarity-mask="true"
      className={cn(
        "relative grid aspect-[8/5] w-full place-items-center overflow-hidden rounded-(--s-r-card) border-[1.5px] border-dashed border-(--s-outline) bg-(--s-fill) text-(--s-subtle) transition-colors duration-150 hover:border-(--s-outline-hover) has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-(--s-focus) has-aria-invalid:border-destructive",
        file && "border-solid",
        className,
      )}
    >
      {file ? (
        // A file of this browser, which the image optimizer can't read.
        <img ref={image} alt="" className="absolute inset-0 size-full object-contain" />
      ) : (
        <span aria-hidden className="flex flex-col items-center gap-1 px-4 text-center">
          <ImagePlus className="mb-1 size-6" />
          <b className="text-sm font-bold text-(--s-ink)">{labels.pick}</b>
          <span className="text-xs">{labels.formats}</span>
        </span>
      )}
      <input
        type="file"
        onChange={(event) => {
          const picked = event.target.files?.[0];
          // Picking the same file again must count as a change.
          event.target.value = "";
          if (picked) onPick(picked);
        }}
        className="absolute inset-0 z-[1] size-full cursor-pointer text-[0] opacity-0 file:cursor-pointer disabled:cursor-default"
        {...input}
      />
      {file && (
        <span aria-hidden className="pointer-events-none absolute end-2 top-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">
          {labels.change}
        </span>
      )}
    </div>
  );
}

/** Shows the file in the image, and frees its address when the file changes. */
function usePreview(file: File | undefined) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!file || !image.current) return;
    const url = URL.createObjectURL(file);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return image;
}
