"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The phone filter sheet's submit button: «عرض 143 منتجًا» while the form
 * still matches the page (that is what applying shows), «عرض النتائج» once
 * the shopper changes a field (the new count isn't known before the request).
 */
export function SouqApplyButton({ label, changedLabel, className }: { label: string; changedLabel: string; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    // Only real fields (the store search box has no name and changes nothing).
    const onChange = (event: Event) => {
      if ((event.target as HTMLInputElement | null)?.name) setChanged(true);
    };
    form.addEventListener("input", onChange);
    form.addEventListener("change", onChange);
    return () => {
      form.removeEventListener("input", onChange);
      form.removeEventListener("change", onChange);
    };
  }, []);
  return (
    <button ref={ref} type="submit" className={className}>
      {changed ? changedLabel : label}
    </button>
  );
}
