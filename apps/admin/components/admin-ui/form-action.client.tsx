"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Textarea } from "@workspace/ui/components/textarea";

type ActionResult = { success: true; message: string } | { success: false; error: string };

export interface FormActionField {
  name: string;
  label: string;
  multiline?: boolean;
  optional?: boolean;
  /** Characters needed before the button turns on (3, or 0 when optional). */
  min?: number;
  /** 500 for a text box, 120 for a line. */
  max?: number;
  placeholder?: string;
}

/**
 * A button that says what will happen, asks for the few texts the action needs
 * (a transfer reference, the reason the seller will read) and runs it. With no
 * `fields` it is a plain confirmation. Name the amount and the person in it.
 */
export function FormAction({
  label,
  title,
  description,
  fields = [],
  above,
  children,
  blocked = false,
  onOpen,
  confirmLabel,
  run,
  variant = "outline",
  size = "sm",
  destructive = false,
  disabled = false,
  wide = false,
  className,
}: {
  label: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  fields?: FormActionField[];
  /** What to look at before answering. */
  above?: ReactNode;
  /** More to answer, below the fields. */
  children?: ReactNode;
  /** That isn't answered yet: the button waits. */
  blocked?: boolean;
  /** Each time the dialog opens. */
  onOpen?: () => void;
  confirmLabel: string;
  /** Gets the trimmed texts by field name. */
  run: (values: Record<string, string>) => Promise<ActionResult>;
  variant?: "default" | "outline" | "ghost";
  size?: "sm" | "default";
  /** The dialog's button is red. */
  destructive?: boolean;
  disabled?: boolean;
  /** Room for pictures; a tall one scrolls. */
  wide?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const textOf = (field: FormActionField) => (values[field.name] ?? "").trim();
  const ready = !blocked && fields.every((field) => textOf(field).length >= (field.min ?? (field.optional ? 0 : 3)));

  const change = (next: boolean) => {
    if (pending) return;
    if (next) {
      setValues({});
      onOpen?.();
    }
    setOpen(next);
  };
  const submit = () =>
    startTransition(async () => {
      const result = await run(Object.fromEntries(fields.map((field) => [field.name, textOf(field)])));
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    });

  return (
    <Dialog open={open} onOpenChange={change}>
      {/* A trigger, so the focus comes back to the button when the dialog closes. */}
      <DialogTrigger asChild>
        <Button variant={variant} size={size} disabled={disabled} className={className}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className={wide ? "max-h-[90dvh] overflow-y-auto sm:max-w-xl" : "sm:max-w-md"}>
        <DialogHeader>
          <DialogTitle className="leading-snug">{title}</DialogTitle>
          {description && (
            <DialogDescription asChild>
              <div>{description}</div>
            </DialogDescription>
          )}
        </DialogHeader>
        {above}
        {fields.length > 0 && (
          <div className="space-y-3">
            {fields.map((field) => {
              const max = field.max ?? (field.multiline ? 500 : 120);
              const control = {
                id: `${formId}-${field.name}`,
                dir: "auto" as const,
                maxLength: max,
                placeholder: field.placeholder,
                value: values[field.name] ?? "",
              };
              const change = (value: string) => setValues((all) => ({ ...all, [field.name]: value }));
              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor={control.id}>
                    {field.label}
                    {field.optional && <span className="font-normal text-muted-foreground">(optional)</span>}
                  </Label>
                  {field.multiline ? (
                    <>
                      <Textarea {...control} rows={3} onChange={(event) => change(event.target.value)} />
                      <p className="text-end text-xs text-muted-foreground tabular-nums">
                        {control.value.length}/{max}
                      </p>
                    </>
                  ) : (
                    <Input {...control} onChange={(event) => change(event.target.value)} />
                  )}
                </div>
              );
            })}
          </div>
        )}
        {children}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant={destructive ? "destructive" : "default"} onClick={submit} disabled={pending || !ready}>
            {pending && <LoaderCircle className="animate-spin" aria-hidden />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
