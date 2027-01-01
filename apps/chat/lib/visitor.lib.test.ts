import { expect, it } from "vitest";
import { VISITOR_HEADER, visitorFetch } from "./visitor.lib";

const DAY = 86_400_000;

function world({ blocked = false } = {}) {
  const saved = new Map<string, string>();
  const sent: (string | null)[] = [];
  const open = (now: number, key = "k") =>
    visitorFetch(key, {
      now: () => now,
      storage: () => {
        if (blocked) throw new Error("blocked");
        return { getItem: (name) => saved.get(name) ?? null, setItem: (name, value) => void saved.set(name, value) };
      },
      send: async (_, init) => {
        sent.push(new Headers(init?.headers).get(VISITOR_HEADER));
        return new Response(null, { headers: { [VISITOR_HEADER]: `token-${sent.length}` } });
      },
    });
  return { open, sent };
}

it("sends the token back, on the next page too, for two days and one website", async () => {
  const { open, sent } = world();
  const first = open(0);
  await first("/");
  await first("/");
  await open(DAY)("/");
  await open(DAY, "other")("/");
  await open(4 * DAY)("/");
  expect(sent).toEqual(["new", "token-1", "token-2", "new", "new"]);
});

it("works where storage is blocked, for as long as the page is open", async () => {
  const { open, sent } = world({ blocked: true });
  const page = open(0);
  await page("/");
  await page("/");
  await open(1)("/");
  expect(sent).toEqual(["new", "token-1", "new"]);
});
