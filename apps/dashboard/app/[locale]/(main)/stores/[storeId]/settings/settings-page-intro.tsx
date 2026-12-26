/**
 * The title of a settings page that has one inside the settings frame (the
 * layout's page header says "Store settings"): Domain, SEO, Social links,
 * Delivery prices and Tracking & pixels. Server-safe.
 */
export function SettingsPageIntro({
  title,
  description,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 max-[600px]:gap-2.5">
      <div className="min-w-0">
        <h2 className="text-[18px] font-bold leading-normal text-(--s-ink) max-[600px]:text-[16.5px]">{title}</h2>
        {description && <p className="mt-0.5 text-pretty text-(length:--s-fs-md) leading-[1.7] text-(--s-muted)">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
