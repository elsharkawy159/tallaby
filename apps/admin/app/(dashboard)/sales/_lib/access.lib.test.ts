import { describe, expect, it } from "vitest";
import { removalText } from "./access.lib";

const manage = { userId: "a", permission: "sales.manage" as const, active: true };
const pay = { userId: "a", permission: "sales.compensation" as const, active: true };
const others = [{ ...manage, userId: "b" }, { ...pay, userId: "b" }];

describe("what removing access says", () => {
  it("only the sales team: nothing is left", () => {
    expect(removalText(manage, [manage, ...others])).toBe("They can't open the sales team any more.");
  });
  it("only pay access: it gave the sales team too, so nothing is left", () => {
    expect(removalText(pay, [pay, ...others])).toBe("They can't open the sales team, see salaries or give access any more.");
  });
  it("one of both: says what stays", () => {
    expect(removalText(pay, [manage, pay, ...others])).toBe("They can't see salaries or give access any more. They can still open the sales team.");
    expect(removalText(manage, [manage, pay, ...others])).toBe("Nothing changes for now: “Sales team and pay” also opens the sales team.");
  });
  it("somebody who is no longer an admin loses nothing now", () => {
    expect(removalText({ ...pay, active: false }, [pay])).toBe("It doesn't work now. After this, it won't come back if they become an admin again.");
  });
  it("somebody who is no longer an admin, with both: says what would come back", () => {
    const [team, both] = [{ ...manage, active: false }, { ...pay, active: false }];
    expect(removalText(team, [team, both])).toBe("It doesn't work now. They keep “Sales team and pay”, which opens the sales team again if they become an admin.");
    expect(removalText(both, [team, both])).toBe("It doesn't work now. They keep “Sales team”, which opens the sales team again if they become an admin, without salaries.");
  });
});
