# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.26.1 --activate

FROM base AS builder
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json tsconfig.json ./
COPY lib ./lib
COPY artifacts/api-server ./artifacts/api-server
COPY artifacts/manuel-lora-60 ./artifacts/manuel-lora-60
COPY scripts ./scripts

RUN pnpm install --no-frozen-lockfile

# Build composite shared libraries
RUN pnpm run typecheck:libs

# Build Vite frontend mounted at root "/"
RUN PORT=80 BASE_PATH=/ pnpm --filter @workspace/manuel-lora-60 run build

# Build Express API server bundle
RUN pnpm --filter @workspace/api-server run build

FROM base AS runner
WORKDIR /app

# Install embedded PostgreSQL inside the same app container for CapRover
RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql gosu \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=80
ENV STATIC_DIR=/app/public
ENV PGDATA=/var/lib/postgresql/data
ENV AUTO_DB_PUSH=true

COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml /app/tsconfig.base.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/lib/db ./lib/db
COPY --from=builder /app/artifacts/api-server/package.json ./artifacts/api-server/package.json
COPY --from=builder /app/artifacts/api-server/dist ./artifacts/api-server/dist
COPY --from=builder /app/artifacts/manuel-lora-60/dist/public ./public
COPY docker-entrypoint.sh /app/docker-entrypoint.sh

RUN chmod +x /app/docker-entrypoint.sh

VOLUME ["/var/lib/postgresql/data"]

EXPOSE 80

ENTRYPOINT ["/app/docker-entrypoint.sh"]
