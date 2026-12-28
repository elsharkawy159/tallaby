"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { useEditorAdapter } from "../adapter.client";
import { createDraftSaver } from "./draft-save.lib";
import { hasPendingChanges, type EditorStore } from "./editor.store";

const DEBOUNCE_MS = 1500;

/**
 * Autosave (reference `use-builder-autosave.ts`): 1.5 s after the last edit,
 * every dirty page, the header/footer and the theme are saved. A version
 * conflict (the store was edited elsewhere) stops saving and asks the seller
 * to reload, so one tab never overwrites the other. `flush()` saves now
 * (before publishing).
 */
export function useEditorAutosave(store: EditorStore) {
  const adapter = useEditorAdapter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [save] = useState(() => createDraftSaver(store));
  const saveStatus = useStore(store, (s) => s.saveStatus);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    return save(adapter);
  }, [save, adapter]);

  useEffect(
    () =>
      store.subscribe((state, previous) => {
        const changed =
          state.pages !== previous.pages ||
          state.header !== previous.header ||
          state.footer !== previous.footer ||
          state.designSystem !== previous.designSystem;
        if (!changed || !hasPendingChanges(state) || state.saveStatus === "conflict") return;
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
      }),
    [store, flush],
  );

  // Unsaved-changes guard on leaving the page.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasPendingChanges(store.getState())) event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [store]);

  return { flush, saveStatus };
}
