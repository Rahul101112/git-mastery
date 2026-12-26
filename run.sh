#!/bin/sh
set -eu
cd "$(dirname "$0")"

# Never merge a former public or alternate port overlay into this stack.
export COMPOSE_FILE=compose.yaml
if [ -f compose.override.yaml ]; then
  COMPOSE_FILE="$COMPOSE_FILE:compose.override.yaml"
fi
case ${1:-host} in
  stop) exec docker compose down ;;
  local) mode=local ;;
  host|public) mode=host ;;
  *) echo "Usage: ./run.sh [host|local|stop]" >&2; exit 2 ;;
esac

# Preserve GitQuest's existing loopback mapping on migration and upgrades.
current=$(docker compose port caddy 8080 2>/dev/null || true)
case "$current" in
  127.0.0.1:*) current=${current##*:} ;;
  *) current= ;;
esac
port=${LOCAL_PORT:-$current}
if [ -z "$port" ] && [ -f .gitquest-local-port ]; then
  port=$(cat .gitquest-local-port)
fi
export LOCAL_PORT=0
if [ -n "$port" ] && [ "$port" -ge 1024 ] 2>/dev/null && [ "$port" -le 65535 ]; then
  if [ "$port" = "$current" ] || python3 -c 'import socket, sys
with socket.socket() as sock:
    try: sock.bind(("127.0.0.1", int(sys.argv[1])))
    except OSError: sys.exit(1)' "$port"; then
    LOCAL_PORT=$port
  fi
fi

docker compose config --format json | python3 -c '
import json,sys
services=json.load(sys.stdin)["services"]
if services["app"].get("ports") or any(
    p.get("host_ip") != "127.0.0.1" or p["target"] != 8080
    for p in services["caddy"]["ports"]
):
    sys.exit("Unsafe port mapping in Compose overrides. Refusing to publish it.")
'
docker compose up -d --build --wait app caddy
addr=$(docker compose port caddy 8080)
case "$addr" in
  127.0.0.1:*) port=${addr##*:} ;;
  *) echo "Expected a loopback-only address." >&2; exit 1 ;;
esac
printf '%s\n' "$port" >.gitquest-local-port
echo "Local URL: http://$addr"
[ "$mode" = host ] || exit 0

ip=${PUBLIC_IP:-}
if [ -z "$ip" ]; then
  ip=$(curl -4fsS --max-time 10 https://api.ipify.org) || {
    echo "Cannot detect IPv4. Run PUBLIC_IP=<Oracle-public-IPv4> ./run.sh host" >&2
    exit 1
  }
fi
python3 scripts/host-caddy.py "$ip" "$port"
host="gitquest.$(printf '%s' "$ip" | tr . -).sslip.io"

for attempt in $(seq 1 30); do
  if curl --noproxy '*' --resolve "$host:443:127.0.0.1" -fs --max-time 4 \
      "https://$host/" -o /dev/null; then
    echo "GitQuest URL: https://$host"
    exit 0
  fi
  sleep 3
done
echo "HTTPS not verified for https://$host. Check DNS and journalctl -u caddy." >&2
exit 1
