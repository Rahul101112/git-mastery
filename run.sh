#!/bin/sh
set -eu
cd "$(dirname "$0")"

case ${1:-public} in
  stop) exec docker compose down ;;
  local) mode=local ;;
  public) mode=public ;;
  *) echo "Usage: ./run.sh [public|local|stop]" >&2; exit 2 ;;
esac

# Check host listeners and Docker mappings (including hosts without docker-proxy).
# A mapping already held by this project's Caddy can be reused on upgrades.
port_available() {
  if docker compose port caddy "${2:-$1}" 2>/dev/null | grep -q ":$1$"; then
    return 0
  fi
  if ! listeners=$(ss -H -ltn "sport = :$1" 2>/dev/null); then
    return 1
  fi
  [ -z "$listeners" ] || return 1
  ! docker ps --format '{{.Ports}}' | grep -q ":$1->"
}

if [ "$mode" = public ]; then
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
  if [ ! -f .gitquest-port ] && port_available 80 && port_available 443; then
    overlay=compose.public.yaml
    echo "Configuring Caddy for $GITQUEST_HOST on TCP ports 80 and 443."
  else
    overlay=compose.alternate.yaml
    # Docker allocates a port atomically on first use. Reuse it if still free.
    GITQUEST_PORT=0
    if [ -f .gitquest-port ]; then
      saved=$(cat .gitquest-port)
      if printf '%s\n' "$saved" | grep -Eq '^[1-9][0-9]{3,4}$' &&
         [ "$saved" -ge 1024 ] && [ "$saved" -le 65535 ] && port_available "$saved" 443; then
        GITQUEST_PORT=$saved
      fi
    fi
    export GITQUEST_PORT
    echo "Leaving 80 and 443 alone and using an alternate HTTPS port."
  fi
  export COMPOSE_FILE=compose.yaml:$overlay
  if [ -f compose.override.yaml ]; then
    COMPOSE_FILE="$COMPOSE_FILE:compose.override.yaml"
  fi
fi

docker compose up -d --build --wait app caddy
echo "Local URL: http://$(docker compose port caddy 8080)"
[ "$mode" = public ] || exit 0

# Verify TLS against the correct CA, even on a VM without NAT loopback.
port=$(docker compose port caddy 443 | head -n 1 | awk -F: '{print $NF}')
url="https://$GITQUEST_HOST"
set --
if [ "$overlay" = compose.alternate.yaml ]; then
  [ "$port" -gt 1023 ] || exit 1
  printf '%s\n' "$port" > .gitquest-port
  url="$url:$port"
  echo "Allow inbound TCP $port in Oracle and the VM firewall for remote access."
  echo "Private HTTPS: clients must trust this Caddy CA. Do not ignore certificate warnings."
  docker compose exec -T caddy cat /data/caddy/pki/authorities/local/root.crt > gitquest-root.crt
  set -- --cacert gitquest-root.crt
fi
for attempt in $(seq 1 30); do
  if curl --noproxy '*' --resolve "$GITQUEST_HOST:$port:127.0.0.1" "$@" \
      -fs --max-time 4 "$url/" -o /dev/null; then
    echo "GitQuest URL: $url"
    exit 0
  fi
  sleep 3
done
echo "HTTPS not ready for $url. Check DNS, Oracle ingress, host firewall and docker compose logs caddy." >&2
exit 1
