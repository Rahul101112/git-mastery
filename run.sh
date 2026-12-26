#!/bin/sh
set -eu
cd "$(dirname "$0")"

case ${1:-public} in
  stop) exec docker compose --profile public down ;;
  local|public) ;;
  *) echo "Usage: ./run.sh [local|public|stop]" >&2; exit 2 ;;
esac

# Stop the previous share before rebuilding or switching to local-only mode.
docker compose --profile public stop tunnel
docker compose up -d --build --wait app caddy
echo "Local URL: http://$(docker compose port caddy 8080)"
[ "${1:-public}" = public ] || exit 0

docker compose --profile public up -d --no-deps --force-recreate tunnel
attempt=0
while [ "$attempt" -lt 60 ]; do
  logs=$(docker compose --profile public logs --no-color tunnel 2>&1)
  url=$(printf '%s\n' "$logs" | grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1)
  if [ -n "$url" ] && printf '%s\n' "$logs" | grep -q 'Registered tunnel connection'; then
    echo "Public URL (temporary): $url"
    exit 0
  fi
  [ -n "$(docker compose --profile public ps -q --status running tunnel)" ] || break
  attempt=$((attempt + 1))
  sleep 2
done

docker compose --profile public logs --tail 10 tunnel >&2
docker compose --profile public stop tunnel
echo "Tunnel unavailable. The local URL still works." >&2
exit 1
