/**
 * Draws a code node that holds store elements (`code-output.ts`), on the
 * storefront's server and in the editor's previews: the cleaned HTML around
 * them, and each element by the renderer's own component with the page's
 * `RenderContext`. Browser-safe: no Liquid engine, no cleaner.
 */
import { Fragment, createElement, type ReactNode } from "react";
import type { ComponentNode } from "../config/schema";
import type { RenderContext } from "../core/types";
import type { DataRecord } from "../elements/data";
import { parseVideoUrl } from "../elements/video";
import { renderElementTree } from "../elements/render";
import type { CodePiece } from "./code-pieces";
import type { StoreElementCall, StoreElementType } from "./store-elements";

export type { CodePiece } from "./code-pieces";

type Args = StoreElementCall["args"];
type NodeOf = (args: Args, id: string) => Pick<ComponentNode, "type" | "props"> & { children?: ComponentNode[] };

/** Each type as an element of the renderer. The arguments are already checked (`readElementArgs`). */
const ELEMENT_NODES: Record<StoreElementType, NodeOf> = {
  form: (args) => ({ type: "storeForm", props: { formId: args.form, layout: args.layout } }),
  video: ({ class: _class, reveal: _reveal, ...props }) => ({ type: "video", props }),
  video_playlist: (args, id) => ({
    type: "videoPlaylist",
    props: { listPosition: args.list, controls: args.controls },
    // The rows share one frame, so a "file" address would load whatever page that server answers, scripts and all.
    children: (Array.isArray(args.videos) ? args.videos : []).filter(({ url }) => typeof url === "string" && parseVideoUrl(url)?.provider !== "file").map((props, i) => ({ id: `${id}-v${i}`, type: "videoItem", props, children: [] })),
  }),
  countdown: (args) => ({ type: "countdown", props: { endsAt: args.ends_at, caption: args.caption } }),
  // A header's search is a link to the shop page with a search icon (`searchLinkParts`); the page's CSS reaches the icon by its type.
  search: (args, id) => {
    const icon: ComponentNode = { id: `${id}-i`, type: "icon", props: { name: "search" }, children: [] };
    const text: ComponentNode[] = args.placeholder ? [{ id: `${id}-t`, type: "text", props: { text: args.placeholder }, children: [] }] : [];
    return { type: "linkBlock", props: { href: "/products" }, children: args.icon === "end" ? [...text, icon] : [icon, ...text] };
  },
  account_button: () => ({ type: "accountLink", props: {} }),
  language_switch: () => ({ type: "languageSwitcher", props: {} }),
  theme_switch: () => ({ type: "themeToggle", props: {} }),
  app_button: () => ({ type: "appInstall", props: {} }),
};

function drawElement({ type, args }: StoreElementCall, id: string, ctx: RenderContext, scope: DataRecord | undefined): ReactNode {
  const node = { children: [], ...ELEMENT_NODES[type](args, id), id };
  // Its own entrance only (`reveal`): what a section plays by itself is for Drag & Drop trees.
  const storeElement = { className: typeof args.class === "string" ? args.class : undefined, reveal: typeof args.reveal === "string" ? args.reveal : undefined };
  return renderElementTree([node], { ...ctx, reveal: false, storeElement }, 1, scope);
}

/**
 * Elements are drawn on every request (only the HTML around them is cached),
 * so a page has a budget for them all: a playlist draws up to 24 videos. In a
 * product card, which a page repeats, only two light ones are drawn.
 */
const PAGE_BUDGET = 60;
const PLAYLIST_COST = 10;
const MAX_IN_CARD = 2;
/** What each page render has used; its `codeSections` is made for that render. Only public pages count. */
const used = new WeakMap<object, number>();

function affordable({ type }: StoreElementCall, index: number, ctx: RenderContext, scope: DataRecord | undefined): boolean {
  if (scope?.kind === "productList" && (index >= MAX_IN_CARD || type === "video_playlist")) return false;
  const page = ctx.codeSections;
  if (ctx.mode !== "public" || !page) return true;
  const total = (used.get(page) ?? 0) + (type === "video_playlist" ? PLAYLIST_COST : 1);
  if (total > PAGE_BUDGET) return false;
  used.set(page, total);
  return true;
}

/**
 * The inside of a code node. A node repeated in product cards gives its
 * elements ids of their own per card, so two forms never share one.
 */
export function drawCodePieces(tree: readonly CodePiece[], nodeId: string, ctx: RenderContext, scope?: DataRecord): ReactNode {
  const base = scope?.kind === "productList" ? `${nodeId}-${scope.record.id}` : nodeId;
  let count = 0;
  const draw = (pieces: readonly CodePiece[]): ReactNode[] =>
    pieces.map((piece, key) => {
      if (typeof piece === "string") return piece;
      if ("element" in piece) {
        const index = count++;
        const id = `${base}-e${index}`;
        if (!affordable(piece.element, index, ctx, scope)) return null;
        return <Fragment key={id}>{drawElement(piece.element, id, ctx, scope)}</Fragment>;
      }
      // Cleaned by `sanitizeCodeHtml` and cut whole from its result (`code-output.ts`).
      if (piece.html !== undefined) return createElement(piece.tag, { ...piece.props, key, dangerouslySetInnerHTML: { __html: piece.html } });
      return createElement(piece.tag, { ...piece.props, key }, ...draw(piece.kids ?? []));
    });
  return draw(tree);
}
