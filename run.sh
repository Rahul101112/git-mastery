#!/bin/sh
set -eu
cd "$(dirname "$0")"

case ${1:-public} in
  stop) exec docker compose down ;;
  local) mode=local ;;
  public) mode=public ;;
  *) echo "Usage: ./run.sh [public|local|stop]" >&2; exit 2 ;;
esac

if [ "$mode" = public ]; then
  # Keep an existing local deployment running if another service owns HTTP(S).
  if command -v ss >/dev/null; then
    for port in 80 443; do
      if ss -H -ltn "sport = :$port" | grep -q . &&
         ! docker compose port caddy "$port" 2>/dev/null | grep -q ":$port$"; then
        echo "TCP $port is in use. See the README for sharing an existing Caddy server." >&2
        exit 1
      fi
    done
  fi
  ip=${PUBLIC_IP:-}
  if [ -z "$ip" ]; then
    ip=$(curl -4fsS --max-time 10 https://api.ipify.org) || {
      echo "Cannot detect IPv4. Run PUBLIC_IP=<Oracle-public-IPv4> ./run.sh" >&2
      exit 1
    }
  fi
  if ! printf '%s\n' "$ip" | awk -F. '
    NR != 1 || NF != 4 { exit 1 }
    { for (i=1;i<=4;i++) if ($i !~ /^(0|[1-9][0-9]?[0-9]?)$/ || $i>255) exit 1 }
    $1==0 || $1==10 || $1==127 || $1>=224 ||
    ($1==169 && $2==254) || ($1==172 && $2>=16 && $2<=31) ||
    ($1==100 && $2>=64 && $2<=127) || ($1==192 && $2==168) { exit 1 }
  '; then
    echo "Expected a public IPv4 address in PUBLIC_IP." >&2
    exit 1
  fi
  GITQUEST_HOST="gitquest.$(printf '%s' "$ip" | tr . -).sslip.io"
  export GITQUEST_HOST
  export COMPOSE_FILE=compose.yaml:compose.public.yaml
  if [ -f compose.override.yaml ]; then
    COMPOSE_FILE="$COMPOSE_FILE:compose.override.yaml"
  fi
  echo "Configuring Caddy for $GITQUEST_HOST on TCP ports 80 and 443."
fi

docker compose up -d --build --wait app caddy
echo "Local URL: http://$(docker compose port caddy 8080)"
[ "$mode" = public ] || exit 0

# Check this host's Caddy directly, even if the VM cannot reach its own public IP.
url="https://$GITQUEST_HOST"
for attempt in $(seq 1 30); do
  if curl --noproxy '*' --resolve "$GITQUEST_HOST:443:127.0.0.1" \
      -fs --max-time 4 "$url/" -o /dev/null; then
    echo "Public URL: $url"
    exit 0
  fi
  sleep 3
done
echo "HTTPS not ready for $url. Check DNS, Oracle ingress, host firewall and docker compose logs caddy." >&2
exit 1
