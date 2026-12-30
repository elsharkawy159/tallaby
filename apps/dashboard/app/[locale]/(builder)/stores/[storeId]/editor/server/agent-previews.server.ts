import { createHash } from "node:crypto";
import { currencyLabelText, parseStoreCurrency } from "@workspace/lib";
import { getStorePreviewProduct } from "@workspace/lib/store-sites/preview-product";
import { storeUrl } from "@workspace/lib/storefront";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import type { EditorAgentTurnView } from "@workspace/store-editor";
import type { SiteLocale } from "@workspace/store-sections";
import type { runEditorAgentTurn } from "@workspace/store-sections/agent-server";
import { codePreviewContentQueries, codePreviewQueries, prepareCodePreview, renderPreparedCodePreview } from "@workspace/store-sections/code-preview";
import { codePreviewShop, loadCodePreviewCatalog, loadCodePreviewPages, previewTheme, type loadCodePreviewStore } from "./code-preview.data";

/**
 * The canvas previews of the code elements an AI turn wrote (the editor's
 * agent, F-83c, and Edit with AI), through the same path as the Code tab's
 * preview. Server only; the store must already be checked against the session
 * seller, and every read is scoped to it again. Never cached.
 */

type StoreRow = NonNullable<Awaited<ReturnType<typeof loadCodePreviewStore>>>;
type CodeNodes = Awaited<ReturnType<typeof runEditorAgentTurn>>["codeNodes"];

/** Stored image path or URL to a URL, as the editor canvas resolves it (same as the code preview). */
export function imageUrl(path: string): string | null {
  if (!path) return null;
  if (/^(https?:)?\/\//.test(path)) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/sellers/${path}`;
}

type Preview = EditorAgentTurnView["previews"][string];

/**
 * One turn's renders, keyed by node id and a hash of what is drawn (the file,
 * name, settings and blocks), so the look check and the final previews draw a
 * code node once. Made per turn inside each core; never module-level (rule 8).
 */
export type AgentRenderCache = Map<string, Preview>;

export const createAgentRenderCache = (): AgentRenderCache => new Map();

const renderKey = (node: CodeNodes[number]) =>
  `${node.nodeId}:${createHash("sha1").update(JSON.stringify([node.file, node.props.name, node.props.settings, node.props.blocks])).digest("hex")}`;

export async function renderAgentCodePreviews(
  sellerId: string,
  storeId: string,
  row: StoreRow,
  locale: SiteLocale,
  defaultLocale: SiteLocale,
  nodes: CodeNodes,
  cache?: AgentRenderCache,
): Promise<EditorAgentTurnView["previews"]> {
  const out: EditorAgentTurnView["previews"] = {};
  const missing: CodeNodes = [];
  for (const node of nodes) {
    const hit = cache?.get(renderKey(node));
    if (hit) out[node.nodeId] = hit;
    else missing.push(node);
  }
  if (missing.length === 0) return out;
  nodes = missing;
  const theme = previewTheme(row);
  const pageType = row.pageKind === "product" ? "product" : "page";
  const [product, customDomain, pages] = await Promise.all([
    pageType === "product" ? getStorePreviewProduct(sellerId, storeId, undefined, { locale }).catch(() => null) : null,
    findActiveCustomDomainForSubdomain(row.subdomain).catch(() => null),
    nodes.length ? loadCodePreviewPages(sellerId, storeId, locale) : [],
  ]);
  const { currency, label } = parseStoreCurrency(row.settings);
  await Promise.all(
    nodes.map(async (node) => {
      const prepared = prepareCodePreview({ nodeId: node.nodeId, file: node.file, name: node.props.name, settings: node.props.settings, blocks: node.props.blocks, theme });
      const catalog = await loadCodePreviewCatalog(sellerId, storeId, codePreviewQueries(prepared, product), locale, codePreviewContentQueries(prepared));
      const rendered = renderPreparedCodePreview(prepared, node.file, {
        locale,
        pageType,
        storeId,
        store: { name: row.name, url: storeUrl(row.subdomain, customDomain), logoUrl: row.logoUrl, ...codePreviewShop(row) },
        pages,
        currency,
        currencyLabel: currencyLabelText(label, locale),
        // Liquid's URLs follow the storefront's language rule for this store (as the Code tab's preview).
        defaultLocale,
        designSystem: { colors: row.colors, typography: row.typography, spacing: row.spacing },
        ...(theme && { theme }),
        catalog,
        product,
        imageUrl,
      });
      const preview: Preview = { html: rendered.html, ...(rendered.tree && { tree: rendered.tree }), css: rendered.css, props: rendered.props as unknown as Record<string, unknown> };
      out[node.nodeId] = preview;
      cache?.set(renderKey(node), preview);
    }),
  );
  return out;
}
