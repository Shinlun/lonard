#!/usr/bin/env bash

# Restores the legacy pg_dump into a throwaway database on the same Postgres
# server used by the app, so the importer can read it with a normal pg client.
#
# Usage: bash src/scripts/restore-legacy-db.sh [path/to/dump.sql]
# Env (defaults read from apps/api/.env):
#   DATABASE_HOST, DATABASE_PORT, DATABASE_USER, DATABASE_PASSWORD
#   LEGACY_DB_NAME (default: lonard_legacy)

set -euo pipefail

# Read DATABASE_* values from apps/api/.env without sourcing it (the file holds
# unquoted values with spaces, e.g. cron expressions, that break `source`).
read_env() {
  [ -f .env ] || return 0
  grep -E "^$1=" .env | head -n 1 | cut -d= -f2-
}

PGHOST="${DATABASE_HOST:-$(read_env DATABASE_HOST)}"
PGPORT="${DATABASE_PORT:-$(read_env DATABASE_PORT)}"
PGUSER="${DATABASE_USER:-$(read_env DATABASE_USER)}"
export PGPASSWORD="${DATABASE_PASSWORD:-$(read_env DATABASE_PASSWORD)}"
PGHOST="${PGHOST:-localhost}"
PGPORT="${PGPORT:-5111}"
PGUSER="${PGUSER:-lonard-user-dev}"
LEGACY_DB="${LEGACY_DB_NAME:-lonard_legacy}"
DUMP_FILE="${1:-../../dump_09-06-2026.sql}"

if [ ! -f "$DUMP_FILE" ]; then
  echo "Dump file not found: $DUMP_FILE" >&2
  exit 1
fi

psql_admin() {
  psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -v ON_ERROR_STOP=1 "$@"
}

echo "Dropping and recreating database \"$LEGACY_DB\"..."
psql_admin -c "DROP DATABASE IF EXISTS \"$LEGACY_DB\";"
psql_admin -c "CREATE DATABASE \"$LEGACY_DB\";"

echo "Ensuring role referenced by the dump exists..."
psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$LEGACY_DB" -v ON_ERROR_STOP=1 \
  -c "DO \$\$ BEGIN CREATE ROLE lonard_admin; EXCEPTION WHEN duplicate_object THEN NULL; END \$\$;"

echo "Restoring dump from $DUMP_FILE..."
psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$LEGACY_DB" -f "$DUMP_FILE" >/dev/null

echo "Legacy database \"$LEGACY_DB\" restored."
