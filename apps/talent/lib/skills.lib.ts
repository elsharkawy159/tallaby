import { FREELANCER_MAX_SKILLS } from "@workspace/lib/freelancers";

/** The skills after typing or pasting some more, up to the limit. Repeated ones are skipped, whatever their case. */
export function addSkills(current: string[], typed: string, max = FREELANCER_MAX_SKILLS): string[] {
  const seen = new Set(current.map((skill) => skill.toLowerCase()));
  const fresh = typed
    .split(/[,،\n]/)
    .map((skill) => skill.trim())
    .filter((skill) => skill && !seen.has(skill.toLowerCase()) && seen.add(skill.toLowerCase()));
  return [...current, ...fresh].slice(0, max);
}
