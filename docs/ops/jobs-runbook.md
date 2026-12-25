# Jobs runbook

How the work outside requests runs, how to turn it on, and what to do when it breaks. Design: [`docs/plans/redis-bullmq.md`](../plans/redis-bullmq.md).

## 1. What there is

| Part | What it does | On today? |
|---|---|---|
| `job_outbox` table (0219) | An order's emails, WhatsApp message, download links and Bosta shipment, saved **with** the order | No: needs 0219 and the switch |
| Runner in the backend | Does those rows and retries them | Runs, with nothing to do |
| `tallaby-worker` container | The same through BullMQ, plus every clock job and send loop | No: needs Redis and the app |
| `redis-queue` | BullMQ's jobs. May be wiped: Postgres knows what is unfinished | No |
| `redis-cache` | Shared rate limits and AI answers. May be wiped | No |

With all of it off, everything works as it did before.

## 2. Turn it on

Do one step at a time, and wait a day or more between them.

### Step 1: save after-order work (no Redis)

1. Deploy the code.
2. Apply `packages/db/migrations/0219_job_outbox.sql` on production: a rolled-back dry run first, then for real. It only adds one table.
3. Open **Admin › System** and press **Turn on**.
4. Place a test order. The card shows the work as done within seconds.

**Undo:** press **Turn off**. Work saved already is still done.

### Step 2: Redis and the worker

In Coolify, on the same server and network, **with no public port**:

1. Check free memory first. You need about 1 GB for the three containers.
2. Create `redis-queue`: Redis 7 or newer, memory limit 384 MB, a long password, a volume, and
   `--maxmemory 256mb --maxmemory-policy noeviction --appendonly yes --appendfsync everysec`.
3. In GitHub, run the **worker-image** workflow by hand once.
4. Create the app `tallaby-worker` from `ghcr.io/elsharkawy159/tallaby-worker:main`, port 3000, stop time 30 seconds, memory limit 512 MB.
5. Copy the backend app's variables to it, then add:

   | Variable | Value |
   |---|---|
   | `REDIS_QUEUE_URL` | `redis://:PASSWORD@<redis-queue host>:6379` |
   | `QUEUES_USER`, `QUEUES_PASSWORD` | For the job screen; the password has 16 characters or more |
   | `SCHEDULES` | Empty for now |

6. Start it. `/health` and `/status` must answer 200.
7. On `tallaby-backend`, set `BACKGROUND_WORK=off` and restart it.
8. In GitHub, set the variable `COOLIFY_WORKER_APP_UUID` and the secret `COOLIFY_WORKER_DEPLOY_TOKEN`. From then on, a push deploys the worker.

**Undo:** remove `BACKGROUND_WORK` from the backend and restart it, then stop the worker. Running both at once is safe.

For the job screen, give the worker the domain you want and put Cloudflare Access in front of it. The page is `/queues`, read-only.

### Step 3: schedules

The list is `apps/backend/src/worker/schedules.ts`. Move one group at a time: `cleanup`, then `regular`, then `money`.

1. Give the storefront, dashboard and admin apps a fixed network name in Coolify, and set these on the worker: `CRON_SECRET` (the same as the apps), `CRON_STOREFRONT_URL`, `CRON_DASHBOARD_URL`, `CRON_ADMIN_URL`, for example `http://storefront:3000`. **Don't use the public addresses:** Cloudflare ends a call after 100 seconds and some jobs take 5 minutes.
2. Set `SCHEDULES=cleanup` and restart the worker.
3. Turn off the same jobs in Coolify's Scheduled Tasks. Don't delete them for a month.
4. After 3 good days: `SCHEDULES=cleanup,regular`. After 3 more: `SCHEDULES=cleanup,regular,money`.

With `regular` on, campaigns are sent every 10 minutes instead of once a day. Then change `scheduleHint` in the dashboard's `messages/ar.json` and `en.json` and the campaigns docs page, which still say "once a day".

**Until this step**, two jobs are still missing in Coolify: `storefront-ui-languages` (`*/10 * * * *`) and `mate-questions-cleanup` (`55 1 * * *`), both on the dashboard app.

### Step 4: shared rate limits

1. Create `redis-cache`: as above, but `--maxmemory 256mb --maxmemory-policy volatile-lru --save "" --appendonly no`, with no volume.
2. Set `REDIS_CACHE_URL` on the dashboard, storefront, marketing, admin and backend apps. `REVALIDATE_SECRET` must be the same in all of them.

**Undo:** remove `REDIS_CACHE_URL`.

## 3. When something is wrong

| You see | Do |
|---|---|
| The uptime email names `api.tallaby.com/api/status` | Open **Admin › System** |
| **Stuck** | Nobody is doing the work. Restart `tallaby-worker`, or the backend if there is no worker |
| **Failed work** | Read the error, fix its cause, press **Retry**. It never sends twice |
| The worker's `/status` says `redis: down` | Start `redis-queue`. Emails still go out: the worker sends them itself after 15 seconds |
| A schedule in `failed` or `late` | Look it up in the job screen, under `schedules` |
| `redis-queue` is full | Nothing is lost. Look for a growing queue in the job screen |
| Redis was wiped | Nothing to do. Unfinished work returns within 5 minutes and schedules are made again |

Good to know:

- Failed work was tried 3 to 8 times over minutes or hours, depending on its kind.
- A WhatsApp message whose send ended unclearly is never repeated on its own. It is in **Admin › WhatsApp**.
- Finished rows are deleted after 30 days.
- Payments, stock and fees never go through a job.

## 4. Add a job

- **After an order event:** add the kind to `packages/db/src/outbox/outbox.types.ts`, its limits to `outbox.lib.ts` and its work to `handlers.ts` (both in `apps/backend/src/worker`). It doesn't compile until all three are there. Write it with `enqueueOutbox(tx, …)` inside the transaction. The handler must be safe to run twice.
- **On a clock:** add the `/api/cron/<name>` route and list it in `schedules.ts`. A test fails if you forget.
