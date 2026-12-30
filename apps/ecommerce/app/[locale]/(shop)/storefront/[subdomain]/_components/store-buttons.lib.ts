/**
 * The storefront's solid button: the store's brand color, not Tallaby's. The
 * shared `Button` default variant is `bg-accent` (the marketplace's color), and
 * the storefront tokens only remap `--primary`, so store buttons that use the
 * default variant add this class to follow the seller's design system.
 * `store-button` and `store-field` are the names a theme's CSS styles our
 * buttons and fields by (theme files, F-148): never rename them.
 */
export const STORE_SOLID_BUTTON =
  "store-button border-0 bg-(--sf-brand) text-(--sf-brand-ink) shadow-none hover:bg-[color-mix(in_srgb,var(--sf-brand)_86%,#000)] hover:text-(--sf-brand-ink)";
