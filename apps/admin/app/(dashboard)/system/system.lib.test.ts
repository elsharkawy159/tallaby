import type { OutboxHealth } from "@workspace/db/outbox";
import { describe, expect, it } from "vitest";
import { jobsState, STUCK_SECONDS } from "./system.lib";

const health = (values: Partial<OutboxHealth> = {}): OutboxHealth => ({
  available: true,
  on: true,
  waiting: 0,
  working: 0,
  failed: 0,
  failedLastHour: 0,
  doneLastDay: 0,
  oldestDueSeconds: 0,
  ...values,
});

describe("jobsState", () => {
  it("tells what matters most first", () => {
    expect(jobsState(health({ available: false, on: false })).title).toBe("Not set up yet");
    expect(jobsState(health({ oldestDueSeconds: STUCK_SECONDS + 1, failed: 3 }))).toMatchObject({ tone: "danger", title: "Stuck" });
    expect(jobsState(health({ failed: 1 })).tone).toBe("warning");
    expect(jobsState(health({ on: false })).title).toBe("Off");
    expect(jobsState(health()).tone).toBe("success");
  });

  it("still shows stuck or failed work after it is turned off", () => {
    expect(jobsState(health({ on: false, oldestDueSeconds: STUCK_SECONDS + 1 })).title).toBe("Stuck");
    expect(jobsState(health({ on: false, failed: 2 })).tone).toBe("warning");
  });
});
