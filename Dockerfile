# AgentShield frontend image — multi-stage production build.
#
#   1. deps    — install every dependency (dev tools included; the build needs them)
#   2. builder — `next build`, producing a self-contained server (.next/standalone)
#   3. runner  — a fresh, small image with ONLY the built server + static files, run as a
#                non-root user. No source, no dev tools, no full node_modules.
#
# NEXT_PUBLIC_API_URL is read by the browser, so Next.js bakes it into the JS at BUILD
# time — pass it as a build arg (docker-compose.yml does), not a runtime env var. It must
# be an address the browser can reach (the backend's published port), never a Docker
# service name.

# ---- 1. deps ----------------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- 2. builder -------------------------------------------------------------
FROM node:20-alpine AS builder
WORKDIR /app
ARG NEXT_PUBLIC_API_URL=http://localhost:8100
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- 3. runner --------------------------------------------------------------
FROM node:20-alpine AS runner
WORKDIR /app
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
