/** The short templated text below a listing's grid (lib/souq/souq-meta.lib.ts `souqCategorySeoText`). */
export function SouqSeoText({ heading, paragraphs }: { heading: string; paragraphs: string[] }) {
  return (
    <section className="space-y-2 border-t pt-6">
      <h2 className="text-base font-semibold break-words">{heading}</h2>
      {paragraphs.map((text, i) => (
        <p key={i} className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {text}
        </p>
      ))}
    </section>
  );
}
