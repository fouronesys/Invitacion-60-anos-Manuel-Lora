#!/bin/sh
set -e

# Add Debian PostgreSQL binaries (e.g. /usr/lib/postgresql/15/bin) to PATH
for pgbin in /usr/lib/postgresql/*/bin; do
  if [ -d "$pgbin" ]; then
    export PATH="$pgbin:$PATH"
    break
  fi
done

PGDATA="${PGDATA:-/var/lib/postgresql/data}"
LOCAL_DB_NAME="${LOCAL_DB_NAME:-manuel_lora}"
STARTED_LOCAL_PG="false"

cleanup() {
  if [ -n "${NODE_PID:-}" ]; then
    kill -TERM "$NODE_PID" 2>/dev/null || true
    wait "$NODE_PID" 2>/dev/null || true
  fi
  if [ "$STARTED_LOCAL_PG" = "true" ]; then
    echo "[caprover] Stopping embedded PostgreSQL cleanly..."
    gosu postgres pg_ctl -D "$PGDATA" -m fast stop || true
  fi
  exit 0
}

trap cleanup TERM INT

if [ -z "$DATABASE_URL" ]; then
  echo "[caprover] Using embedded PostgreSQL inside this container..."
  mkdir -p "$PGDATA" /run/postgresql
  chown -R postgres:postgres "$PGDATA" /run/postgresql
  chmod 700 "$PGDATA"

  if [ ! -f "$PGDATA/PG_VERSION" ]; then
    echo "[caprover] Initializing fresh PostgreSQL cluster (zero sample data)..."
    gosu postgres initdb -D "$PGDATA" --auth=trust --username=postgres --encoding=UTF8
  fi

  # Remove stale postmaster.pid if container crashed previously
  rm -f "$PGDATA/postmaster.pid"

  gosu postgres pg_ctl -D "$PGDATA" -l /tmp/postgres.log -o "-h 127.0.0.1 -p 5432" start
  STARTED_LOCAL_PG="true"

  i=0
  until gosu postgres pg_isready -h 127.0.0.1 -p 5432 -U postgres >/dev/null 2>&1; do
    i=$((i + 1))
    if [ "$i" -ge 30 ]; then
      echo "[caprover] Embedded PostgreSQL failed to become ready."
      cat /tmp/postgres.log || true
      exit 1
    fi
    sleep 1
  done

  if ! gosu postgres psql -h 127.0.0.1 -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${LOCAL_DB_NAME}'" | grep -q 1; then
    echo "[caprover] Creating database '${LOCAL_DB_NAME}'..."
    gosu postgres createdb -h 127.0.0.1 -U postgres "$LOCAL_DB_NAME"
  fi

  export DATABASE_URL="postgresql://postgres@127.0.0.1:5432/${LOCAL_DB_NAME}"
fi

# Auto-generate and persist SESSION_SECRET if not configured in CapRover env vars
if [ -z "$SESSION_SECRET" ]; then
  SECRET_FILE="${PGDATA}/.session_secret"
  if [ ! -f "$SECRET_FILE" ]; then
    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))" > "$SECRET_FILE"
    chmod 600 "$SECRET_FILE"
  fi
  export SESSION_SECRET="$(cat "$SECRET_FILE")"
fi

if [ "${AUTO_DB_PUSH:-true}" = "true" ]; then
  echo "[caprover] Ensuring PostgreSQL tables exist (no sample guests seeded)..."
  pnpm --filter @workspace/db run push --force
fi

echo "[caprover] Starting Manuel Lora 60 server on port ${PORT:-80}..."
node --enable-source-maps /app/artifacts/api-server/dist/index.mjs &
NODE_PID=$!
wait "$NODE_PID"
