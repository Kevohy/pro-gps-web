# Protrack GPS website: production image for Dokploy (build context = repository root).
#
# SMTP settings are NOT used here. They are read when the container runs, from
# Dokploy > Environment. Never add them as ARG or ENV in this file.
#
# Test email from inside the running container:  email-test

ARG NODE_IMAGE=node:24-alpine

# ---- dependencies (cached until the lockfile changes)
FROM ${NODE_IMAGE} AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci --no-audit --no-fund

# ---- build
FROM deps AS build
COPY . .
# Public site-verification codes (not secret): they are printed in the page source.
ARG NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
ARG NEXT_PUBLIC_BING_SITE_VERIFICATION
# Public on/off switch (not secret) for the shop checkout, tracking and admin pages.
# 1 = on. Anything else = those pages stay hidden in production.
ARG NEXT_PUBLIC_ORDERS_ENABLED
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---- run
FROM ${NODE_IMAGE} AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# The API address inside Dokploy's network is set at run time with API_INTERNAL_URL
# (for example http://protrack-api:4000). It is not a secret.

COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public ./apps/web/public

# The email test command and the two small packages it needs.
COPY --from=build /repo/node_modules/nodemailer ./node_modules/nodemailer
COPY --from=build /repo/node_modules/server-only ./node_modules/server-only
COPY --from=build /repo/apps/web/lib/email.ts ./apps/web/lib/email.ts
COPY --from=build /repo/apps/web/scripts/test-email.mjs ./apps/web/scripts/test-email.mjs
RUN printf '#!/bin/sh\nexec node --conditions=react-server --disable-warning=MODULE_TYPELESS_PACKAGE_JSON /app/apps/web/scripts/test-email.mjs "$@"\n' > /usr/local/bin/email-test \
 && chmod +x /usr/local/bin/email-test

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:3000/robots.txt || exit 1
CMD ["node", "apps/web/server.js"]
