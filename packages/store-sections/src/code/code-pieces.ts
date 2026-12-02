import type { StoreElementCall } from "./store-elements";

/**
 * One part of a code node that holds store elements: text, a tag, or an
 * element. A tag without an element inside keeps its cleaned HTML whole;
 * `props` are the cleaned attributes as React names them.
 */
export type CodePiece = string | { tag: string; props: Record<string, unknown>; html?: string; kids?: CodePiece[] } | { element: StoreElementCall };
