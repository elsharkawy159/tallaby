import { describe, expect, it } from "vitest";
import { shippingRuleInputSchema } from "@workspace/lib/shipping/rules-dto";
import { RULE_TEMPLATES } from "./rule-templates.lib";
import { EMPTY_RULE, toRuleDraft, toRuleInput } from "./rule-form.lib";

const CAT = "11111111-1111-4111-8111-111111111111";

describe("rule form values", () => {
  it("each ready rule survives draft → input unchanged", () => {
    for (const template of RULE_TEMPLATES) {
      const input = template.build({ categoryIds: [CAT] });
      const parsed = shippingRuleInputSchema.parse(toRuleInput(toRuleDraft(input)));
      expect(parsed, template.key).toEqual(input);
    }
  });

  it("weight is typed in kg and saved in grams", () => {
    const draft = { ...EMPTY_RULE, conditions: [{ type: "total_weight" as const, min: "2.5", max: "" }] };
    const parsed = shippingRuleInputSchema.parse(toRuleInput({ ...draft, action: { ...draft.action, amount: "10" } }));
    expect(parsed.conditions).toEqual([{ type: "total_weight", min: 2500, max: null }]);
    expect(toRuleDraft(parsed).conditions).toEqual([{ type: "total_weight", min: "2.5", max: "" }]);
  });

  it("take off saves a negative amount", () => {
    const draft = { ...EMPTY_RULE, action: { ...EMPTY_RULE.action, direction: "decrease" as const, amount: "15" } };
    expect(shippingRuleInputSchema.parse(toRuleInput(draft)).action).toEqual({ type: "add_fixed", amount: -15 });
  });

  it("an empty amount fails the schema", () => {
    expect(shippingRuleInputSchema.safeParse(toRuleInput(EMPTY_RULE)).success).toBe(false);
  });
});
