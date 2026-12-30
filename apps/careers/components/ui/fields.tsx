import { ChevronDown } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";

/* Form fields with the seller dashboard's look (apps/dashboard/components/seller-ui/fields.tsx). */

export const fieldClass =
  "h-(--s-h-field) w-full rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 text-sm text-(--s-text) outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-(--s-placeholder) focus:border-(--s-primary) focus:shadow-[0_0_0_4px_var(--s-focus-soft)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive";

/** The same look for a box that holds an input and something else. */
export const fieldBoxClass =
  "flex h-(--s-h-field) items-center overflow-hidden rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) transition-[border-color,box-shadow] duration-150 focus-within:border-(--s-primary) focus-within:shadow-[0_0_0_4px_var(--s-focus-soft)] has-aria-invalid:border-destructive has-disabled:opacity-60 [&_:focus-visible]:outline-none";

/** Label, hint and error around one control. The control's id is `htmlFor`; name the error with `errorId(id)`. */
export function Field({
  label,
  hint,
  note,
  error,
  htmlFor,
  className,
  children,
}: {
  label: React.ReactNode;
  /** Short text opposite the label: "optional", a counter, a link. */
  hint?: React.ReactNode;
  note?: React.ReactNode;
  error?: React.ReactNode;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-(length:--s-fs-md) font-bold text-(--s-text)">
          {label}
        </label>
        {hint && <small className="text-xs font-medium text-(--s-faint)">{hint}</small>}
      </div>
      {children}
      {error ? (
        <p id={htmlFor && errorId(htmlFor)} role="alert" className="text-xs font-semibold text-destructive">
          {error}
        </p>
      ) : (
        note && <p className="text-xs text-pretty text-(--s-subtle)">{note}</p>
      )}
    </div>
  );
}

const errorId = (id: string) => `${id}-error`;

/** Marks a control as wrong and points screen readers at `Field`'s message. */
export const invalidProps = (id: string, error: unknown) => (error ? { "aria-invalid": true, "aria-describedby": errorId(id) } : {});

export function FieldRow({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("grid grid-cols-2 gap-3 max-[720px]:grid-cols-1", className)} {...props} />;
}

export function TextInput({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(fieldClass, className)} {...props} />;
}

export function TextArea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(fieldClass, "h-auto min-h-28 resize-y py-3 leading-[1.8]", className)} {...props} />;
}

export function SelectInput({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select className={cn(fieldClass, "cursor-pointer appearance-none pe-9", className)} {...props} />
      <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-(--s-subtle)" />
    </span>
  );
}

/** An on/off switch over a real checkbox, so it also works in a plain form. */
export function Toggle({ label, className, ...props }: Omit<React.ComponentProps<"input">, "type"> & { label: React.ReactNode }) {
  return (
    <label className={cn("relative inline-flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px] text-(--s-text) has-disabled:cursor-not-allowed", className)}>
      <input type="checkbox" role="switch" className="peer absolute size-px opacity-0" {...props} />
      <span
        aria-hidden
        className="relative h-[26px] w-11 shrink-0 rounded-full bg-(--s-field-strong) transition-colors duration-150 after:absolute after:start-[3px] after:top-[3px] after:size-5 after:rounded-full after:bg-white after:shadow-[0_1px_3px_rgb(0_0_0/0.2)] after:transition-[inset-inline-start] after:duration-150 peer-checked:bg-(--s-primary) peer-checked:after:start-[21px] peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--s-focus) peer-disabled:opacity-45"
      />
      {label}
    </label>
  );
}
