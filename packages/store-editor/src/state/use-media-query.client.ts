"use client";

import { useMediaQuery } from "@workspace/ai-chat-ui";

export { useMediaQuery };

/** Below Tailwind `lg` (1024px): panels and the inspector open as bottom sheets. */
export const useIsBelowLg = () => useMediaQuery("(max-width: 1023.98px)");
/** Below Tailwind `xl` (1280px), e.g. a 1024px laptop: the open panel floats over the canvas instead of pushing it narrower (owner, F-74). */
export const useIsBelowXl = () => useMediaQuery("(max-width: 1279.98px)");
