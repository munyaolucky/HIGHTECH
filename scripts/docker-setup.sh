#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "Docker Engine and the Docker Compose plugin are required." >&2
  exit 1
fi

if [[ ! -f .env ]]; then
  cp .env.example .env
fi

ensure_env() {
  local key="$1"
  local value="$2"
  local line current
  line="$(grep -m1 "^${key}=" .env || true)"
  current="${line#*=}"
  current="${current%\"}"
  current="${current#\"}"
  current="${current%\'}"
  current="${current#\'}"

  if [[ -n "$current" ]]; then
    return
  fi

  if [[ -n "$line" ]]; then
    sed -i "s|^${key}=.*$|${key}=\"${value}\"|" .env
  else
    printf '%s="%s"\n' "$key" "$value" >> .env
  fi
}

read_env() {
  local line value
  line="$(grep -m1 "^$1=" .env || true)"
  value="${line#*=}"
  value="${value%\"}"
  value="${value#\"}"
  value="${value%\'}"
  value="${value#\'}"
  printf '%s' "$value"
}

ensure_env SQL_USER hitech
ensure_env SQL_DB_NAME hitech_college
ensure_env SQL_PASSWORD "$(openssl rand -hex 32)"
ensure_env SESSION_SECRET "$(openssl rand -hex 32)"
ensure_env SEED_DEFAULT_PASSWORD "HT!$(openssl rand -hex 18)"
ensure_env BOOTSTRAP_ADMIN_EMAIL admin@hitech.ac.ke
ensure_env BOOTSTRAP_ADMIN_NAME "System Administrator"

session_secret="$(read_env SESSION_SECRET)"
if (( ${#session_secret} < 32 )); then
  ensure_env SESSION_SECRET "$(openssl rand -hex 32)"
fi

seed_password="$(read_env SEED_DEFAULT_PASSWORD)"
if (( ${#seed_password} < 12 )) ||
  [[ ! "$seed_password" =~ [A-Z] ]] ||
  [[ ! "$seed_password" =~ [a-z] ]] ||
  [[ ! "$seed_password" =~ [0-9] ]] ||
  [[ ! "$seed_password" =~ [^A-Za-z0-9] ]]; then
  ensure_env SEED_DEFAULT_PASSWORD "HT!$(openssl rand -hex 18)"
fi

chmod 600 .env
echo "Required local settings are saved in .env; secret values are not printed."
docker compose config --quiet
docker compose up --build --wait --wait-timeout 300 -d
docker compose ps
app_port="$(read_env APP_PORT)"
echo "HI-TECH is ready at http://localhost:${app_port:-8080}"
