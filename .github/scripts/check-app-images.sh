#!/usr/bin/env bash
# Starts the API and web images like a new installation, on an empty database,
# and checks that the first admin can sign in.
# Usage: check-app-images.sh <API image> <web image>
set -euo pipefail

api_image=$1
web_image=$2
prefix="lonard-images-check-$$"
origin=https://app.example
# Only used by the containers of this check
password=$(openssl rand -hex 16)

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "--- API logs"
    docker logs --tail 60 "$prefix-api" 2>&1 || true
  fi
  docker rm -f -v "$prefix-api" "$prefix-web" "$prefix-db" "$prefix-storage" > /dev/null 2>&1 || true
  docker network rm "$prefix" > /dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT

wait_for() { # <description> <command...>
  local description=$1
  shift
  for _ in $(seq 40); do
    if "$@" > /dev/null 2>&1; then
      echo "ok: $description"
      return
    fi
    sleep 1
  done
  echo "FAILED: $description"
  return 1
}

docker network create "$prefix" > /dev/null
docker run -d --name "$prefix-db" --network "$prefix" --network-alias db \
  -e POSTGRES_USER=lonard -e POSTGRES_PASSWORD="$password" -e POSTGRES_DB=lonard \
  postgres:17-alpine > /dev/null
docker run -d --name "$prefix-storage" --network "$prefix" --network-alias storage \
  -e RUSTFS_ACCESS_KEY=lonard -e RUSTFS_SECRET_KEY="$password" \
  rustfs/rustfs:1.1.0 > /dev/null
wait_for 'database' docker exec "$prefix-db" pg_isready -h 127.0.0.1 -U lonard
wait_for 'storage' docker exec "$prefix-storage" curl -sf http://127.0.0.1:9000/health

docker run -d --name "$prefix-api" --network "$prefix" -p 127.0.0.1::3000 \
  -e API_PORT=3000 -e BETTER_AUTH_SECRET="$password" \
  -e CLIENTS_WEB_APP_URL="$origin" -e TRUSTED_ORIGINS="$origin" \
  -e INITIAL_ADMIN_EMAIL=admin@example.com -e INITIAL_ADMIN_PASSWORD="$password" \
  -e DATABASE_HOST=db -e DATABASE_PORT=5432 \
  -e DATABASE_USER=lonard -e DATABASE_PASSWORD="$password" -e DATABASE_NAME=lonard \
  -e STORAGE_ENDPOINT=storage -e STORAGE_PORT=9000 -e STORAGE_BUCKET=lonard -e STORAGE_REGION=us-east-1 \
  -e STORAGE_ACCESS_KEY=lonard -e STORAGE_SECRET_KEY="$password" \
  -e MAILJET_API_KEY=unused -e MAILJET_SECRET_KEY=unused \
  -e MAILJET_BASE_TEMPLATE_ID=1 -e MAILJET_PERIODIC_RECAP_TEMPLATE_ID=2 \
  -e FROM_EMAIL=noreply@example.com -e FROM_NAME=Lonard \
  "$api_image" > /dev/null
docker run -d --name "$prefix-web" -p 127.0.0.1::80 "$web_image" > /dev/null

api="http://$(docker port "$prefix-api" 3000/tcp | head -1)"
web="http://$(docker port "$prefix-web" 80/tcp | head -1)"

wait_for 'the API answers' curl -sf "$api/api/auth/get-session"
# Needs the tables, so the migrations of the image, and the first admin
wait_for 'the first admin signs in' curl -sf -X POST "$api/api/auth/sign-in/email" \
  -H 'Content-Type: application/json' -H "Origin: $origin" \
  -d "{\"email\":\"admin@example.com\",\"password\":\"$password\"}"
wait_for 'the web app answers' curl -sf "$web/login"
