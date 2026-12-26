"use client";

import { useState } from "react";
import { AI_CHOICES, isAiChoice, type AiChoice } from "@workspace/ai/choice";
import { ChoiceCard, ChoiceGroup } from "@workspace/ui/components/choice-card";
import { FormAction, Pill } from "@/components/admin-ui";
import { setAiChoiceAction } from "./ai-choice.server";
import { AI_CHOICE_LABELS } from "./ai-usage.lib";

/** Costs are measured on one product autofill (docs/ai.md §6). */
const DESCRIPTIONS: Record<AiChoice, string> = {
  gemini: "The default. About $0.002 to fill in a product.",
  claude_haiku: "The cheapest: about $0.0015 a product. A few seconds slower on long texts.",
  claude_sonnet: "The strongest: about $0.03 a product, 14 times Gemini. AI points don't cover it.",
};

/** Pick, then confirm: it changes the AI of every seller. */
export function AiChoicePicker({ current, canChange }: { current: AiChoice; canChange: boolean }) {
  const [picked, setPicked] = useState(current);
  // After a switch the page refreshes with the new choice, which may also come from another admin.
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setPicked(current);
  }
  const name = AI_CHOICE_LABELS[picked];

  return (
    <div className="space-y-4">
      <ChoiceGroup
        columns={3}
        stack
        value={picked}
        onValueChange={(value) => isAiChoice(value) && setPicked(value)}
        disabled={!canChange}
        aria-label="AI that answers sellers"
      >
        {AI_CHOICES.map((choice) => (
          <ChoiceCard
            key={choice}
            value={choice}
            indicator
            title={
              <span className="flex flex-wrap items-center gap-2">
                {AI_CHOICE_LABELS[choice]}
                {choice === current && <Pill tone="success">In use</Pill>}
              </span>
            }
            description={DESCRIPTIONS[choice]}
            className="justify-start"
          />
        ))}
      </ChoiceGroup>
      {canChange && (
        <FormAction
          label={picked === current ? "Switch" : `Switch to ${name}`}
          variant="default"
          disabled={picked === current}
          title={`Use ${name} for every seller?`}
          description={
            picked === "claude_sonnet"
              ? "It costs about 14 times more than Gemini, and AI points don't cover that. When your Claude credit runs out, Gemini answers instead."
              : picked === "claude_haiku"
                ? "When Claude fails or its credit runs out, Gemini answers instead."
                : "Claude Haiku stays as the last backup when Gemini fails."
          }
          confirmLabel="Switch"
          run={() => setAiChoiceAction(picked)}
        />
      )}
    </div>
  );
}
