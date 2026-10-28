#!/bin/sh
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
if [ ! -f .env ]; then
  echo 'Falta infra/supabase/.env; consultar docs/fase-2/ENTORNO_COMPOSE.md.' >&2
  exit 1
fi
case "${1:-}" in
  start) docker compose --env-file .env -f compose.yaml up -d --wait --wait-timeout 180 ;;
  stop) docker compose --env-file .env -f compose.yaml stop ;;
  status) docker compose --env-file .env -f compose.yaml ps ;;
  logs) shift; docker compose --env-file .env -f compose.yaml logs --tail 100 "$@" ;;
  *) echo 'Uso: sh infra/supabase/compose.sh {start|stop|status|logs [servicio]}' >&2; exit 2 ;;
esac
