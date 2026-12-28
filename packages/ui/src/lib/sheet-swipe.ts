/**
 * Pull a bottom sheet down to close it (touch only). One gesture for every
 * dialog, sheet and panel that sits on the bottom edge of the screen: the
 * component adds it through `useSheetSwipe` and nothing happens while the same
 * element is a centred dialog or a side sheet.
 */

/** Movement (px) before a touch is judged a pull or something else. */
const LOCK_PX = 6;
/** Released past this share of its height, the sheet closes. */
const CLOSE_SHARE = 0.3;
/** …or past this many px, so a tall sheet doesn't need a long pull. */
const CLOSE_PX = 160;
/** A flick (px/ms) closes it once it has moved a little. */
const FLICK_SPEED = 0.45;
const FLICK_MIN_PX = 24;
/** A finger that rested this long (ms) before lifting is not a flick. */
const FLICK_MAX_REST = 80;
/** A press held this long (ms) on a draggable item lifts the item (the editor's lists), not the sheet. */
const HOLD_MS = 180;
const SLIDE_MS = 220;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Whether a sheet pulled `distance` px down and let go at `speed` px/ms closes; if not it springs back. */
export function pullShouldClose(distance: number, height: number, speed: number): boolean {
  if (distance <= 0 || height <= 0) return false;
  return distance >= Math.min(height * CLOSE_SHARE, CLOSE_PX) || (speed >= FLICK_SPEED && distance >= FLICK_MIN_PX);
}

/** What a touch that moved (dx, dy) is: not clear yet, a pull down, or something else (scroll up, sideways). */
export function pullIntent(dx: number, dy: number): "wait" | "pull" | "other" {
  if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return "wait";
  return dy > Math.abs(dx) * 1.2 ? "pull" : "other";
}

/** On the bottom edge, as wide as the screen, and not covering all of it. */
export function isBottomSheetRect(
  rect: { top: number; bottom: number; width: number },
  viewport: { width: number; height: number },
): boolean {
  return rect.bottom >= viewport.height - 2 && rect.width >= viewport.width - 2 && rect.top > 2;
}

/** The touch belongs to the content: a slider or handle (`touch-action: none`), or a list that can still scroll up. */
function contentKeepsTouch(target: Element | null, sheet: HTMLElement): boolean {
  for (let el = target; el; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
    if (el === sheet) return false;
    if (el instanceof HTMLInputElement && el.type === "range") return true;
    if (getComputedStyle(el).touchAction === "none") return true;
  }
  return false;
}

/** Closes the top layer the way the Escape key does, so a dialog that refuses to close while it saves still refuses. */
function pressEscape(sheet: HTMLElement) {
  // Not bubbling: Radix listens on the document in the capture phase; the app's own shortcuts don't hear it.
  sheet.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: false, cancelable: true }));
}

/** Adds the gesture to a sheet's element; returns its removal. `onClose` replaces Escape for sheets that aren't Radix layers. */
export function attachSheetSwipe(sheet: HTMLElement, onClose?: () => void): () => void {
  let phase: "idle" | "watching" | "pulling" | "closing" = "idle";
  let startX = 0;
  let startY = 0;
  let startT = 0;
  let distance = 0;
  let speed = 0;
  let lastY = 0;
  let lastT = 0;
  let timer = 0;

  const overlay = () => {
    const el = sheet.previousElementSibling;
    return el instanceof HTMLElement && el.dataset.slot?.endsWith("overlay") ? el : null;
  };

  const paint = (offset: number, animate: boolean) => {
    const slide = animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sheet.style.transition = slide ? `transform ${SLIDE_MS}ms ${EASE}` : "none";
    sheet.style.transform = offset ? `translateY(${offset}px)` : "";
    const scrim = overlay();
    if (scrim) {
      scrim.style.transition = slide ? `opacity ${SLIDE_MS}ms ${EASE}` : "none";
      scrim.style.opacity = offset ? String(Math.max(0, 1 - offset / sheet.offsetHeight)) : "";
    }
  };

  /** The enter and exit animations would move the sheet against the finger. */
  const stopAnimations = () => {
    sheet.style.setProperty("animation", "none", "important");
    overlay()?.style.setProperty("animation", "none", "important");
  };

  const springBack = () => {
    phase = "idle";
    paint(0, true);
    // Hand the element's own transition back (the editor's sheet animates its height).
    timer = window.setTimeout(() => {
      sheet.style.transition = "";
    }, SLIDE_MS);
  };

  const close = () => {
    phase = "closing";
    paint(sheet.offsetHeight, true);
    timer = window.setTimeout(() => {
      if (onClose) {
        // The element may stay on the page in another shape (a field that was lifted into a sheet).
        onClose();
        phase = "idle";
        paint(0, false);
        sheet.style.transition = "";
        return;
      }
      pressEscape(sheet);
      // Still open (it is saving, or it asks first): bring it back.
      timer = window.setTimeout(() => {
        if (sheet.isConnected && sheet.dataset.state !== "closed") springBack();
      }, 80);
    }, SLIDE_MS);
  };

  const onStart = (event: TouchEvent) => {
    if (phase === "closing") return;
    if (phase === "pulling") {
      springBack(); // a second finger
      return;
    }
    phase = "idle";
    if (event.touches.length !== 1) return;
    const viewport = { width: document.documentElement.clientWidth, height: window.innerHeight };
    if (!isBottomSheetRect(sheet.getBoundingClientRect(), viewport)) return;
    if (contentKeepsTouch(event.target instanceof Element ? event.target : null, sheet)) return;
    const touch = event.touches[0]!;
    window.clearTimeout(timer);
    phase = "watching";
    startX = touch.clientX;
    startY = lastY = touch.clientY;
    startT = lastT = event.timeStamp;
    distance = speed = 0;
  };

  const onMove = (event: TouchEvent) => {
    if (phase !== "watching" && phase !== "pulling") return;
    const touch = event.touches[0]!;
    if (phase === "watching") {
      const intent = pullIntent(touch.clientX - startX, touch.clientY - startY);
      if (intent === "wait") return;
      const held = event.timeStamp - startT >= HOLD_MS;
      const onDraggable = event.target instanceof Element && event.target.closest("[aria-roledescription]");
      if (intent === "other" || (held && onDraggable)) {
        phase = "idle";
        return;
      }
      phase = "pulling";
      stopAnimations();
    }
    if (event.cancelable) event.preventDefault();
    distance = Math.max(0, touch.clientY - startY);
    const elapsed = event.timeStamp - lastT;
    if (elapsed > 0) speed = (touch.clientY - lastY) / elapsed;
    lastY = touch.clientY;
    lastT = event.timeStamp;
    paint(distance, false);
  };

  const onEnd = (event: TouchEvent) => {
    if (phase === "watching") phase = "idle";
    if (phase !== "pulling") return;
    const flick = event.timeStamp - lastT < FLICK_MAX_REST ? speed : 0;
    if (pullShouldClose(distance, sheet.offsetHeight, flick)) close();
    else springBack();
  };

  const onCancel = () => {
    if (phase === "pulling") springBack();
    else if (phase === "watching") phase = "idle";
  };

  sheet.addEventListener("touchstart", onStart, { passive: true });
  sheet.addEventListener("touchmove", onMove, { passive: false });
  sheet.addEventListener("touchend", onEnd);
  sheet.addEventListener("touchcancel", onCancel);
  return () => {
    window.clearTimeout(timer);
    sheet.removeEventListener("touchstart", onStart);
    sheet.removeEventListener("touchmove", onMove);
    sheet.removeEventListener("touchend", onEnd);
    sheet.removeEventListener("touchcancel", onCancel);
  };
}
