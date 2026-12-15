import type { ComponentNode, SectionInstance } from "@workspace/store-sections";

/**
 * Binding a Liquid library section to the store's own forms (ROADMAP F-146b),
 * as `prepareTemplateForStore` binds a Liquid theme's: a code `form` setting
 * holding a ready-made form kind (`newsletter`, `contact`) gets the store's
 * form id of that kind. A newsletter entry whose form is empty asks for the
 * store's newsletter form. Nothing is created: without such a form the
 * section is left as it is. Pure.
 */

/** A ready-made form kind, never a form id (ids hold digits); the same rule as `prepare.ts`. */
const FORM_KIND = /^[a-z][a-z_-]*$/;
const NEWSLETTER = "newsletter";

type CodeProps = { schema?: { settings?: unknown }; settings?: Record<string, unknown> };

/** `[setting id, kind]` of each form setting of a code node that names (or, for a newsletter entry, lacks) a form. */
function formSettings(node: ComponentNode, category: string): [string, string][] {
  if (node.type !== "code") return [];
  const props = node.props as CodeProps;
  const defs = Array.isArray(props.schema?.settings) ? (props.schema.settings as { id?: unknown; type?: unknown }[]) : [];
  const out: [string, string][] = [];
  for (const def of defs) {
    if (def.type !== "form" || typeof def.id !== "string") continue;
    const value = props.settings?.[def.id];
    if (typeof value === "string" && FORM_KIND.test(value)) out.push([def.id, value]);
    else if ((value === undefined || value === null || value === "") && category === NEWSLETTER) out.push([def.id, NEWSLETTER]);
  }
  return out;
}

const codeNodes = (nodes: readonly ComponentNode[] | undefined): ComponentNode[] =>
  (nodes ?? []).flatMap((node) => [...(node.type === "code" ? [node] : []), ...codeNodes(node.children)]);

/** The form kinds this section needs, first-seen order. */
export function libraryFormKinds(section: SectionInstance, category: string): string[] {
  return [...new Set(codeNodes(section.componentTree).flatMap((node) => formSettings(node, category).map(([, kind]) => kind)))];
}

function bindNode(node: ComponentNode, formIds: Readonly<Record<string, string>>, category: string): ComponentNode {
  const bound = formSettings(node, category).filter(([, kind]) => formIds[kind]);
  const children = node.children.map((child) => bindNode(child, formIds, category));
  const changed = children.some((child, i) => child !== node.children[i]);
  if (!bound.length && !changed) return node;
  const props = node.props as CodeProps;
  return {
    ...node,
    ...(bound.length && { props: { ...node.props, settings: { ...props.settings, ...Object.fromEntries(bound.map(([id, kind]) => [id, formIds[kind]!])) } } }),
    children,
  };
}

/** The section with each form setting set to the store's form of its kind; the same object when none applies. */
export function bindLibraryForms(section: SectionInstance, formIds: Readonly<Record<string, string>>, category: string): SectionInstance {
  if (!section.componentTree) return section;
  const tree = section.componentTree.map((node) => bindNode(node, formIds, category));
  return tree.some((node, i) => node !== section.componentTree![i]) ? { ...section, componentTree: tree } : section;
}
