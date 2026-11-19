# AgentShield frontend image — multi-stage production build.
#
#   1. deps    — install every dependency (dev tools included; the build needs them)
#   2. builder — `next build`, producing a self-contained server (.next/standalone)
#   3. runner  — a fresh, small image with ONLY the built server + static files, run as a
#                non-root user. No source, no dev tools, no full node_modules.
#
# Nothing environment-specific is baked in: the backend URL etc. are read from env vars
# when the container starts (API_URL, DEFAULT_AGENT_URL, DEFAULT_AGENT_NAME — see
# app/lib/runtime-config.ts), so one image serves every environment.

# ---- 1. deps ----------------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- 2. builder -------------------------------------------------------------
FROM node:20-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- 3. runner --------------------------------------------------------------
FROM node:20-alpine AS runner
# Pull in Alpine security patches (openssl, musl, zlib, ...) newer than the base image,
# and drop the package managers: the server only needs `node`, and npm's bundled
# dependencies (tar, pacote, sigstore, ...) are where most image CVEs come from.
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
WORKDIR /app
# PORT / HOSTNAME are read by the Next.js server at start-up; override them like any env var.
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3100 \
    HOSTNAME=0.0.0.0

# The standalone server (with the node_modules it needs) + the static assets it serves.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# node:alpine ships an unprivileged `node` user.
USER node

EXPOSE 3100

CMD ["node", "server.js"]
