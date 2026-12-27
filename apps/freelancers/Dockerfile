# syntax=docker/dockerfile:1
#
# Production image for apps/freelancers (freelancers.tallaby.com, ROADMAP.md
# F-182), self-hosted on Hetzner through Coolify. Built in CI
# (.github/workflows/freelancers-image.yml), never on the server.
# Setup: docs/ops/freelancers-setup.md.
#
# Build context = repo root:
#   docker build -f apps/freelancers/Dockerfile --build-arg NEXT_PUBLIC_SUPABASE_URL=... .
#
# Only NEXT_PUBLIC_* values are build args (they ship to the browser anyway).
# No page reads the database during the build. Runtime server env lives in Coolify.

ARG NODE_IMAGE=node:24-slim

# ---- 1. Prune the monorepo to freelancers and the workspace packages it uses ----
FROM ${NODE_IMAGE} AS pruner
WORKDIR /repo
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY . .
# turbo comes from the root devDependencies (pinned in pnpm-lock.yaml).
RUN TURBO_VERSION="$(node -p "require('./package.json').devDependencies.turbo")" \
  && npx --yes "turbo@${TURBO_VERSION}" prune freelancers --docker

# ---- 2. Install dependencies (cached while no package.json/lockfile changes) ----
FROM ${NODE_IMAGE} AS builder
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1 \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# pnpm version from the root package.json "packageManager" field.
COPY --from=pruner /repo/package.json ./package.json
RUN corepack enable && corepack install
COPY --from=pruner /repo/out/json/ ./
COPY --from=pruner /repo/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

# ---- 3. Build freelancers ----
COPY --from=pruner /repo/out/full/ ./

# Public, browser-visible values inlined at build time (every NEXT_PUBLIC_*
# read by apps/freelancers and the workspace packages it imports).
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_ROOT_DOMAIN
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL} \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY} \
    NEXT_PUBLIC_ROOT_DOMAIN=${NEXT_PUBLIC_ROOT_DOMAIN}

# Built with pnpm directly rather than `turbo build`: no workspace package has
# a build step, and turbo's strict env mode would drop NEXT_OUTPUT and the
# NEXT_PUBLIC_* values not listed in turbo.json.
ENV NEXT_OUTPUT=standalone
# Commit SHA from CI: the deploy id of `perDeploy` cache keys
# (packages/cache DEPLOY_ID), here for prerendering and in the runner at run time.
ARG DEPLOY_ID
ENV DEPLOY_ID=${DEPLOY_ID}
# Optional secret (docs/ops/server-actions-key.md): with the same key in every build, pages left open
# keep working after a deploy. Without it each build makes its own.
RUN --mount=type=secret,id=server_actions_key,required=false \
    if [ -s /run/secrets/server_actions_key ]; then \
      NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(cat /run/secrets/server_actions_key)"; export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY; \
    fi \
  && pnpm --filter freelancers build

# ---- 4. Runtime: only the traced standalone output ----
FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ARG DEPLOY_ID
ENV DEPLOY_ID=${DEPLOY_ID}
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# Exit when the shared DB pool wedges so Docker restarts the container
# (packages/db/src/drizzle/pool-watchdog.ts, incident 2026-12-09).
ENV DB_POOL_WATCHDOG=1
# Exit when our own /api/health stops answering, whatever hangs it, so Docker
# restarts the container (packages/lib/src/ops/self-probe-watchdog.ts, incident 2026-12-09).
ENV SELF_PROBE_WATCHDOG=1

# The official image ships an unprivileged `node` user (uid 1000).
COPY --from=builder --chown=node:node /repo/apps/freelancers/.next/standalone ./
COPY --from=builder --chown=node:node /repo/apps/freelancers/.next/static ./apps/freelancers/.next/static
COPY --from=builder --chown=node:node /repo/apps/freelancers/public ./apps/freelancers/public

# Resized photos. Mount a persistent Coolify volume at
# /app/apps/freelancers/.next/cache/images so they survive redeploys instead of being
# downloaded again from Supabase. Created here owned by `node`, so a new volume is writable.
RUN mkdir -p /app/apps/freelancers/.next/cache/images && chown -R node:node /app/apps/freelancers/.next/cache

USER node
EXPOSE 3000

# /robots.txt (app/robots.ts, static) is outside the proxy.ts matcher (no
# Supabase session call, no locale rewrite), so it only checks the server is up.
# Coolify runs the same file (Healthcheck > Container command: node /app/healthcheck.mjs),
# so a deploy keeps the old container until this one answers (docs/ops/jobs-runbook.md).
COPY --chown=node:node <<'EOF' /app/healthcheck.mjs
const response = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/robots.txt`).catch(() => null);
process.exit(response?.ok ? 0 : 1);
EOF
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD ["node", "/app/healthcheck.mjs"]

CMD ["node", "apps/freelancers/server.js"]
