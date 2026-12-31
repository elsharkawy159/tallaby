import { expect, it } from "vitest";
import { isInvitePath } from "./marketplace-host.client";

it("knows the pages of an invite email, in every language, and no other", () => {
  for (const path of ["/invite/abc", "/en/invite/abc", "/ar/invite/abc", "/en/invite/stop/abc"]) expect(isInvitePath(path)).toBe(true);
  for (const path of ["/", "/en", "/blog/invite/abc", "/invites/abc", "/en/pricing"]) expect(isInvitePath(path)).toBe(false);
});
