/** The starting site of a new store, the non-destructive template apply merge and the code-defined templates. */
export * from "./starter";
export * from "./apply";
export * from "./types";
export * from "./prepare";
export * from "./essentials";
export * from "./library-order";
export * from "./no-discounts";
export * from "./catalog";
export * from "./releases";
export * from "./traits";
export * from "./facts";
export * from "./meta";
export * from "./demo-catalog";
export * from "./demo-product";
export * from "./preview";
export * from "./editions";
export { CLASSIC_KEY, CLASSIC_DESIGNS, classicConfig } from "./classic";
export { themeFilesConfig } from "./theme-files";
export { classicConfigWithEdition, classicWithEdition } from "./classic/niche-content";
export * from "./library-ref";
export * from "./library-fields";
export { codeLibraryDesign, codeLibraryTree, designRef, hasPatchRefs, storedTemplateRefConfig, templateRefConfig, toLibraryRefs, type ToRefsOptions } from "./ref-config";
export * from "./fill-translations";
export * from "./ai-translate";
export { landingHome, pinLandingProduct } from "./kit/landing-home";
/** A section that is one Liquid `code` element (F-146c: the editor edits it by settings only). */
export { isLiquidSection } from "./_liquid";
