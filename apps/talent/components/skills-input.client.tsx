"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { FREELANCER_MAX_SKILLS, FREELANCER_SKILL_MAX } from "@workspace/lib/freelancers";
import { Button, TextInput } from "@/components/ui";
import { addSkills } from "@/lib/skills.lib";

type Props = { id: string; name: string; skills: string[]; /** How many can be added. */ max?: number; onChange: (skills: string[]) => void; "aria-invalid"?: boolean; "aria-describedby"?: string };

/** Skills one by one, or many at once with commas. Text left in the box counts when the person moves on. */
export function SkillsInput({ skills, max = FREELANCER_MAX_SKILLS, onChange, ...input }: Props) {
  const t = useTranslations("fields");
  const tCommon = useTranslations("common");
  const [typed, setTyped] = useState("");
  const full = skills.length >= max;
  const take = () => {
    if (!typed.trim()) return;
    onChange(addSkills(skills, typed, max));
    setTyped("");
  };
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-2">
        <TextInput
          {...input}
          value={typed}
          disabled={full}
          enterKeyHint="done"
          autoComplete="off"
          placeholder={t("skillsPlaceholder")}
          onChange={(event) => setTyped(event.target.value)}
          onBlur={take}
          onKeyDown={(event) => {
            // Enter also ends a word in some keyboards (IME): that one is not ours.
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            take();
          }}
        />
        <Button variant="outline" disabled={full || !typed.trim()} onClick={take} className="h-(--s-h-field)">
          {tCommon("add")}
        </Button>
      </div>
      {skills.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <li key={skill} className="flex max-w-full items-center rounded-full bg-(--s-fill) ps-3 text-[13px] text-(--s-text)">
              <span className={[...skill].length > FREELANCER_SKILL_MAX ? "truncate text-destructive" : "truncate"}>{skill}</span>
              <button
                type="button"
                aria-label={t("removeSkill", { skill })}
                onClick={() => onChange(skills.filter((other) => other !== skill))}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-(--s-subtle) hover:text-destructive max-[600px]:size-10"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
