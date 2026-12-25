import { z } from "zod";
import { schedulesOf, type Schedule, type ScheduleApp } from "./schedules";

/**
 * The worker container's settings, checked once at the start: a wrong one stops
 * it with the variable's name, never its value (docs/ops/jobs-runbook.md).
 */

const origin = z.string().url().transform((url) => url.replace(/\/+$/, ""));

const schema = z.object({
  /** The queue Redis: `noeviction`, private network only. */
  REDIS_QUEUE_URL: z.string().regex(/^rediss?:\/\//, "must start with redis:// or rediss://"),
  APP_ENV: z.string().default("production"),
  PORT: z.coerce.number().int().positive().default(3000),
  SCHEDULES: z.string().optional(),
  CRON_SECRET: z.string().min(16).optional(),
  /** Inside the server's own network: through Cloudflare a call ends after 100 seconds. */
  CRON_STOREFRONT_URL: origin.optional(),
  CRON_DASHBOARD_URL: origin.optional(),
  CRON_ADMIN_URL: origin.optional(),
  QUEUES_USER: z.string().min(1).optional(),
  QUEUES_PASSWORD: z.string().min(16).optional(),
});

export type WorkerConfig = {
  redisUrl: string;
  /** BullMQ's own key prefix (ioredis's `keyPrefix` breaks it). */
  prefix: string;
  port: number;
  schedules: Schedule[];
  cronSecret: string | null;
  cronUrls: Partial<Record<ScheduleApp, string>>;
  /** Bull Board is served only with both. */
  board: { user: string; password: string } | null;
};

export function readWorkerConfig(source: Record<string, string | undefined> = process.env): WorkerConfig {
  // An empty variable in Coolify means "not set".
  const env = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ""));
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Worker settings: ${problems.join("; ")}`);
  }
  const values = parsed.data;
  const schedules = schedulesOf(values.SCHEDULES);
  const cronUrls = { storefront: values.CRON_STOREFRONT_URL, dashboard: values.CRON_DASHBOARD_URL, admin: values.CRON_ADMIN_URL };
  if (schedules.length > 0) {
    const missing = [
      ...(values.CRON_SECRET ? [] : ["CRON_SECRET"]),
      ...[...new Set(schedules.map((schedule) => schedule.app))].filter((app) => !cronUrls[app]).map((app) => `CRON_${app.toUpperCase()}_URL`),
    ];
    if (missing.length > 0) throw new Error(`Worker settings: SCHEDULES needs ${missing.join(", ")}`);
  }
  return {
    redisUrl: values.REDIS_QUEUE_URL,
    prefix: `tby:${values.APP_ENV}:q`,
    port: values.PORT,
    schedules,
    cronSecret: values.CRON_SECRET ?? null,
    cronUrls,
    board: values.QUEUES_USER && values.QUEUES_PASSWORD ? { user: values.QUEUES_USER, password: values.QUEUES_PASSWORD } : null,
  };
}
