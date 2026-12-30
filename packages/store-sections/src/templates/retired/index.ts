import type { TemplateDefinition } from "../types";
import { ANBAR } from "./anbar";
import { BUQJA } from "./buqja";
import { FASHION_WARM } from "./fashion-warm";
import { GHILAF } from "./ghilaf";
import { ISHARA } from "./ishara";
import { KHUSLA } from "./khusla";
import { MIRAH } from "./mirah";
import { RAZAZ } from "./razaz";
import { SINNARA } from "./sinnara";
import { SITARA } from "./sitara";
import { WAMDA } from "./wamda";

export { RETIRED_THEMES, replacementTheme } from "./keys";

/**
 * The code of the themes in `RETIRED_THEMES`: offered nowhere, never
 * installed. Stores that use one still read its header, footer and section
 * order from here (`getStoredTemplate`). Delete a theme's folder only when no
 * store has its key.
 */
export const RETIRED_TEMPLATES: readonly TemplateDefinition[] = [SITARA, FASHION_WARM, KHUSLA, MIRAH, ISHARA, WAMDA, GHILAF, BUQJA, SINNARA, ANBAR, RAZAZ];
