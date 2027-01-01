"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { COPY, ERRORS } from "../_lib/sales.copy";

/**
 * Asks before something happens and says what it does. `run` answers null when it is
 * done, or what went wrong: the dialog then stays open with it ("" when a field already
 * says it). The focus goes back to the button that opened it.
 */
export function AskDialog({
  open,
  onClose,
  title,
  text,
  confirmLabel,
  destructive = false,
  returnTo,
  about = "",
  run,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  /** The field that gets the focus back, when no button opened this. */
  returnTo?: string;
  /** What was chosen in it. What went wrong goes away when this changes. */
  about?: string;
  run: () => string | null | Promise<string | null>;
  children?: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<{ text: string; about: string } | null>(null);
  const busy = useRef(false);
  const opener = useRef<HTMLElement | null>(null);

  const close = () => {
    if (busy.current) return;
    setError(null);
    onClose();
  };
  const confirm = () => {
    // A second click before the first render.
    if (busy.current) return;
    busy.current = true;
    setError(null);
    startTransition(async () => {
      let problem: string | null = ERRORS.failed;
      try {
        problem = await run();
      } catch {
        // Keeps the general message.
      } finally {
        busy.current = false;
      }
      if (problem === null) close();
      else setError(problem ? { text: problem, about } : null);
    });
  };

  // Gone at once: its texts belong to what was asked, and that is over.
  if (!open) return null;
  return (
    <Dialog open onOpenChange={(next) => !next && close()}>
      <DialogContent
        onOpenAutoFocus={() => (opener.current = returnTo ? document.getElementById(returnTo) : (document.activeElement as HTMLElement | null))}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus();
        }}
      >
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            // Portals bubble in React: never submit the form behind.
            event.stopPropagation();
            confirm();
          }}
        >
          <DialogHeader>
            <DialogTitle className="leading-snug [overflow-wrap:anywhere]">{title}</DialogTitle>
            <DialogDescription>{text}</DialogDescription>
          </DialogHeader>
          {children}
          {error?.about === about && (
            <p role="alert" className="text-sm text-destructive-foreground">
              {error.text}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={pending}>
              {COPY.cancel}
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={pending} aria-busy={pending}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
