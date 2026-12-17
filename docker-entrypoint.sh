#!/bin/sh
set -e

if [ -n "$DATABASE_URL" ] && [ "${AUTO_DB_PUSH:-true}" = "true" ]; then
  echo "[caprover] Synchronizing PostgreSQL schema with Drizzle..."
  pnpm --filter @workspace/db run push --force
fi

echo "[caprover] Starting Manuel Lora 60 server on port ${PORT:-80}..."
exec node --enable-source-maps /app/artifacts/api-server/dist/index.mjs
