import { Fragment } from "react";
import { souqBidiSegments } from "@/lib/souq/souq-page.lib";

/**
 * Renders a templated Souq sentence (intros, SEO text, search titles) with
 * every isolated name (`souqIsolate`) in its own `<bdi>`, so a Latin store
 * name keeps its place inside Arabic text and the reverse (P9).
 */
export function SouqBidiText({ text }: { text: string }) {
  return (
    <>
      {souqBidiSegments(text).map((segment, i) =>
        segment.isolate ? <bdi key={i}>{segment.text}</bdi> : <Fragment key={i}>{segment.text}</Fragment>,
      )}
    </>
  );
}
