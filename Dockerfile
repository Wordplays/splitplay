# SplitPay — submission Docker image
# Build:  docker build -t splitpay:latest .
# Run:    docker run -p 3001:3001 -p 3000:3000 splitpay:latest
#
# Multi-stage: installs deps with Bun, runs API (3001) + Web (3000) via supervisor.

# ---------- Stage 1: build ----------
FROM oven/bun:1.4.5 AS build
WORKDIR /app

COPY package.json bun.lock* ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/indexer/package.json apps/indexer/
COPY packages/shared/package.json packages/shared/
COPY packages/sdk/package.json packages/sdk/
RUN bun install --frozen-lockfile || bun install

COPY . .
RUN bun run build || true

# ---------- Stage 2: runtime ----------
FROM oven/bun:1.4.5 AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT_API=3001
ENV PORT_WEB=3000

COPY --from=build /app /app

# s6-overlay style supervisor is overkill; use a tiny shell script
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 3000 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -sf http://localhost:3001/health || exit 1

ENTRYPOINT ["/entrypoint.sh"]
