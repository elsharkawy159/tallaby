/** robots.txt as RFC 9309 says: our own group, else `*`; the longest matching path wins, and allow wins a tie. */

export type Robots = { rules: { allow: boolean; path: string }[]; delayMs: number; maps: string[] };

const MAX_RULES = 500;
const MAX_DELAY_MS = 10_000;

export function parseRobots(text: string, agent: string): Robots {
  const groups: { agents: string[]; rules: Robots["rules"]; delayMs: number }[] = [];
  const maps: string[] = [];
  let open = false;
  for (const line of text.split(/\r?\n|\r/)) {
    const match = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(line);
    if (!match) continue;
    const name = match[1]!.toLowerCase();
    const value = match[2]!.trim();
    if (name === "sitemap") {
      if (value) maps.push(value);
      continue;
    }
    if (name === "user-agent") {
      // Agents in a row share the rules below them.
      if (!open) groups.push({ agents: [], rules: [], delayMs: 0 });
      groups.at(-1)!.agents.push(value.toLowerCase());
      open = true;
      continue;
    }
    const group = groups.at(-1);
    if (!group) continue;
    open = false;
    if ((name === "allow" || name === "disallow") && value && group.rules.length < MAX_RULES) group.rules.push({ allow: name === "allow", path: value });
    if (name === "crawl-delay" && Number(value) > 0) group.delayMs = Math.min(Number(value) * 1000, MAX_DELAY_MS);
  }
  const own = groups.filter(({ agents }) => agents.includes(agent.toLowerCase()));
  const used = own.length ? own : groups.filter(({ agents }) => agents.includes("*"));
  return { rules: used.flatMap(({ rules }) => rules), delayMs: Math.max(0, ...used.map(({ delayMs }) => delayMs)), maps };
}

/** Matches without a regex, so no pattern can make it slow. */
function matches(pattern: string, path: string): boolean {
  const toEnd = pattern.endsWith("$");
  const parts = (toEnd ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(parts[0]!)) return false;
  let at = parts[0]!.length;
  for (const [index, part] of parts.entries()) {
    if (index === 0) continue;
    if (toEnd && index === parts.length - 1) return path.length - part.length >= at && path.endsWith(part);
    const found = path.indexOf(part, at);
    if (found === -1) return false;
    at = found + part.length;
  }
  return !toEnd || at === path.length;
}

export function robotsAllow(rules: Robots["rules"], url: string): boolean {
  const { pathname, search } = new URL(url);
  const path = pathname + search;
  let best: { allow: boolean; path: string } | null = null;
  for (const rule of rules) {
    if (best && (rule.path.length < best.path.length || (rule.path.length === best.path.length && !rule.allow))) continue;
    if (matches(rule.path, path)) best = rule;
  }
  return best?.allow ?? true;
}
