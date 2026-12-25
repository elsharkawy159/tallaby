import { describe, expect, it } from "vitest";
import { readWorkerConfig } from "./config";

const base = { REDIS_QUEUE_URL: "redis://:secret-password@redis-queue:6379" };
const cron = {
  CRON_SECRET: "x".repeat(20),
  CRON_STOREFRONT_URL: "http://storefront:3000/",
  CRON_DASHBOARD_URL: "http://dashboard:3000",
  CRON_ADMIN_URL: "http://admin:3000",
};

describe("worker settings", () => {
  it("needs only Redis; schedules and the job screen are off by default", () => {
    expect(readWorkerConfig(base)).toMatchObject({ prefix: "tby:production:q", port: 3000, schedules: [], board: null });
  });

  it("reads an empty variable as not set", () => {
    expect(readWorkerConfig({ ...base, SCHEDULES: "", QUEUES_USER: " ", CRON_ADMIN_URL: "" })).toMatchObject({ schedules: [], board: null });
  });

  it("refuses schedules it couldn't call, naming what is missing", () => {
    expect(() => readWorkerConfig({ ...base, SCHEDULES: "cleanup" })).toThrow("CRON_SECRET");
    expect(() => readWorkerConfig({ ...base, ...cron, CRON_DASHBOARD_URL: undefined, SCHEDULES: "money" })).toThrow("CRON_DASHBOARD_URL");
    const config = readWorkerConfig({ ...base, ...cron, SCHEDULES: "cleanup,regular,money" });
    expect(config.cronUrls.storefront).toBe("http://storefront:3000");
    expect(config.schedules.length).toBeGreaterThan(20);
  });

  it("never puts a value in its error", () => {
    const problem = (env: Record<string, string>) => {
      try {
        readWorkerConfig(env);
        return "";
      } catch (error) {
        return (error as Error).message;
      }
    };
    const text = problem({ REDIS_QUEUE_URL: "http://:secret-password@redis", QUEUES_PASSWORD: "short-one" });
    expect(text).toContain("REDIS_QUEUE_URL");
    expect(text).toContain("QUEUES_PASSWORD");
    expect(text).not.toMatch(/secret-password|short-one/);
  });
});
