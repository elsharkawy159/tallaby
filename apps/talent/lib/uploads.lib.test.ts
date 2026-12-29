import { describe, expect, it } from "vitest";
import { roomFor, savedUploads, storedPaths, uploadsReducer, type UploadsState } from "./uploads.lib";

const start = (state: UploadsState, ...keys: string[]) => uploadsReducer(state, { type: "started", uploads: keys.map((key) => ({ key, preview: `blob:${key}` })) });

describe("uploads", () => {
  it("counts only stored pictures as saved, in the order they were picked", () => {
    let state = start(savedUploads(["me/old.webp"]), "a", "b");
    expect(storedPaths(state)).toEqual(["me/old.webp"]);
    state = uploadsReducer(state, { type: "stored", key: "b", path: "me/b.webp", single: false });
    state = uploadsReducer(state, { type: "stored", key: "a", path: "me/a.webp", single: false });
    expect(storedPaths(state)).toEqual(["me/old.webp", "me/a.webp", "me/b.webp"]);
  });

  it("keeps the old picture when its replacement fails, and says why", () => {
    const state = uploadsReducer(start(savedUploads(["me/old.webp"]), "a"), { type: "failed", key: "a", problem: "size", name: "big.png" });
    expect(storedPaths(state)).toEqual(["me/old.webp"]);
    expect(state.uploads).toHaveLength(1);
    expect(state.problem).toEqual({ problem: "size", name: "big.png" });
  });

  it("a stored single picture replaces the ones picked before it, not the one picked after", () => {
    let state = start(savedUploads(["me/old.webp"]), "a", "b");
    state = uploadsReducer(state, { type: "stored", key: "a", path: "me/a.webp", single: true });
    expect(state.uploads.map((upload) => upload.key)).toEqual(["a", "b"]);
    state = uploadsReducer(state, { type: "stored", key: "b", path: "me/b.webp", single: true });
    expect(storedPaths(state)).toEqual(["me/b.webp"]);
  });

  it("ignores a picture that finishes after it was removed", () => {
    let state = uploadsReducer(start(savedUploads([]), "a"), { type: "removed", key: "a" });
    state = uploadsReducer(state, { type: "progress", key: "a", progress: 0.5 });
    state = uploadsReducer(state, { type: "stored", key: "a", path: "me/a.webp", single: false });
    expect(state.uploads).toEqual([]);
  });

  it("clears the last problem when new pictures are picked", () => {
    const refused = uploadsReducer(savedUploads([]), { type: "refused", problem: "too_many" });
    expect(refused.problem?.problem).toBe("too_many");
    expect(start(refused, "a").problem).toBeNull();
  });

  it("has room for the rest of a gallery, and always for one replacement", () => {
    expect(roomFor(savedUploads(["1", "2", "3"]), 8)).toBe(5);
    expect(roomFor(savedUploads(["1"]), 1)).toBe(1);
  });
});
