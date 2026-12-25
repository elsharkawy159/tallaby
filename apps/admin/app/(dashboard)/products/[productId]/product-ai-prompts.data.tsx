import type { ProductAiPromptRow } from "@workspace/lib/products/ai-prompts/server";
import { EmptyState, Panel, PanelBody, PanelHeader, Pill, dateTime } from "@/components/admin-ui";
import { AI_SOURCE_LABELS } from "../products.lib";

/**
 * "AI prompts" on Admin › Products › <product> (0181): what the seller (or an
 * admin for the store) typed for each AI fill saved into this product. Rendered
 * as plain text (React escapes it), never as HTML. `prompts` is null when they
 * could not be read (0181 not applied).
 */
export function ProductAiPromptsPanel({ prompts }: { prompts: ProductAiPromptRow[] | null }) {
  return (
    <Panel>
      <PanelHeader
        title="AI prompts"
        description="What was typed for each AI fill. Photos and PDFs are only counted, not kept."
      />
      <PanelBody className="gap-3">
        {!prompts?.length ? (
          <EmptyState title="No prompt recorded." hint="Products made before Nov 26, 2026 or by a file import have none." />
        ) : (
          prompts.map((prompt) => (
            <div key={prompt.id} className="space-y-2 rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <Pill tone="primary">{AI_SOURCE_LABELS[prompt.mode === "edit" ? "autofill_edit" : "autofill_add"]}</Pill>
                {prompt.source === "admin" && <Pill>By a Tallaby admin</Pill>}
                <span>{dateTime(prompt.createdAt)}</span>
                <span>
                  · {prompt.imageCount} {prompt.imageCount === 1 ? "photo" : "photos"} · PDF: {prompt.hasPdf ? "yes" : "no"}
                </span>
                {prompt.cached && <span>· from cache (no new model call)</span>}
              </div>
              {prompt.promptText ? (
                <pre
                  dir="auto"
                  className="rounded-md bg-muted p-3 font-sans text-sm whitespace-pre-wrap [overflow-wrap:anywhere]"
                >
                  {prompt.promptText}
                </pre>
              ) : (
                <p className="text-sm text-muted-foreground">No text (photos or a PDF only).</p>
              )}
            </div>
          ))
        )}
      </PanelBody>
    </Panel>
  );
}
