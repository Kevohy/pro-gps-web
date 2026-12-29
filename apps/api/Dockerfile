# Protrack GPS orders, bookings and email API: production image for Dokploy.
# Build context = repository root:  docker build -f apps/api/Dockerfile .
#
# No settings or secrets are used while building. Everything (DATABASE_URL, SMTP,
# TRACKING_SECRET...) is read when the container starts, from Dokploy > Environment.
# Never add them as ARG or ENV in this file. See DEPLOY.md.
#
# One image, three roles (APP_ROLE): all (default: API + email worker), api, worker.
# Migrations run on start (safe with several containers); set RUN_MIGRATIONS=0 to skip.

ARG NODE_IMAGE=node:24-alpine

# ---- production dependencies (cached until the lockfile changes)
FROM ${NODE_IMAGE} AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci --no-audit --no-fund --omit=dev --workspace @protrack/api --include-workspace-root=false

# ---- run (Node 24 runs the TypeScript source directly: no build step)
FROM ${NODE_IMAGE} AS run
WORKDIR /app
ENV NODE_ENV=production \
    PORT=4000 \
    HOST=0.0.0.0

COPY --from=deps /repo/node_modules ./node_modules
COPY apps/api/package.json ./
COPY apps/api/src ./src
COPY apps/api/migrations ./migrations
# Only the operator scripts. The development seed (dev-seed.ts) is never shipped.
COPY apps/api/scripts/create-admin.ts apps/api/scripts/staff-mfa.ts apps/api/scripts/email-check.ts ./scripts/

USER node
EXPOSE 4000
# /health checks the database too. A worker-only container (APP_ROLE=worker) has
# no web server: turn its health check off in Dokploy.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:4000/health || exit 1
CMD ["node", "src/main.ts"]
