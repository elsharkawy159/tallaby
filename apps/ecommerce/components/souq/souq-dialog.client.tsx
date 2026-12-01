"use client";

import type { ButtonHTMLAttributes } from "react";

/** The ids of Souq's two layout dialogs (rendered once by the layout). */
export const SOUQ_DRAWER_ID = "souq-drawer";
export const SOUQ_HOW_ID = "souq-how";
/** Dispatched on a dialog just before it opens (the drawer renders its list then). */
export const SOUQ_DIALOG_OPEN_EVENT = "souq:open";

/**
 * Opens a native <dialog> by id as a modal (focus moves in and is kept there,
 * Esc closes, the page behind is inert). A trigger inside another open dialog
 * closes that one first. A click on the backdrop closes it: the dialog has no
 * padding and its content fills it, so only the backdrop hits the dialog itself.
 */
export function openSouqDialog(id: string, from?: Element | null): void {
  const dialog = document.getElementById(id);
  if (!(dialog instanceof HTMLDialogElement)) return;
  const current = from?.closest("dialog");
  if (current && current !== dialog) current.close();
  if (!dialog.dataset.souqBound) {
    dialog.dataset.souqBound = "1";
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
  if (dialog.open) return;
  dialog.dispatchEvent(new Event(SOUQ_DIALOG_OPEN_EVENT));
  dialog.showModal();
}

type TriggerProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "onClick"> & { target: string };

/** A button that opens one of the layout's dialogs. */
export function SouqDialogButton({ target, children, ...props }: TriggerProps) {
  return (
    <button
      {...props}
      type="button"
      aria-haspopup="dialog"
      aria-controls={target}
      onClick={(event) => openSouqDialog(target, event.currentTarget)}
    >
      {children}
    </button>
  );
}
