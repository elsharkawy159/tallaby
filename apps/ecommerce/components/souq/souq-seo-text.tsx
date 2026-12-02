import { SouqBidiText } from "./souq-bidi-text";

/** The short templated text below a listing's grid (lib/souq/souq-meta.lib.ts `souqCategorySeoText`). */
export function SouqSeoText({ heading, paragraphs }: { heading: string; paragraphs: string[] }) {
  return (
    <section className="souq-panel space-y-2 px-4 py-5 md:px-6">
      <h2 className="text-base font-semibold break-words text-(--souq-ink)">
        <SouqBidiText text={heading} />
      </h2>
      {paragraphs.map((text, i) => (
        <p key={i} className="max-w-3xl text-sm leading-relaxed text-(--souq-muted)">
          <SouqBidiText text={text} />
        </p>
      ))}
    </section>
  );
}
