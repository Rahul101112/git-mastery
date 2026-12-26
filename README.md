# Git Mastery

Interactive Git practice in the browser. Work through 100 scenarios from fundamentals to expert topics in a terminal, with a live commit graph and a goal checklist.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:8080.

## What’s inside

- In-browser Git engine (objects, refs, index, merge, rebase, remotes)
- Curriculum of 100 practical scenarios
- Labs, drills, and a free practice sandbox
- Progress stored in the browser

## Run with Docker and Caddy

### Oracle VM with an existing host Caddy

Run this inside the existing checkout of the `docker-caddy` branch as an
administrator. Requires Docker Compose v2.20.2+, Python 3, curl and the
host Caddy CLI. Existing inbound HTTPS and ACME validation must work.

```sh
git pull --ff-only origin docker-caddy
./run.sh host
```

Host Caddy handles public TLS on the existing ports 80 and 443. GitQuest
publishes one HTTP listener on **127.0.0.1 only**. The launcher reuses its
current loopback port when possible, including on migration from the older
public high-port setup. Otherwise Docker assigns an available port. The
launcher remembers it in `.gitquest-local-port`. Leave all high ports
closed in Oracle and the VM firewall. No new ingress rules are needed.

The launcher gets the outbound IPv4 via api.ipify.org. For a VM behind NAT
or a proxy, supply the instance's actual public IPv4 instead, for example
`PUBLIC_IP=203.0.113.42 ./run.sh host`. The corresponding example hostname
is `gitquest.203-0-113-42.sslip.io`. This third-party DNS service exposes the
IP in the name. A stable address requires a stable IP. Caddy obtains and
renews the public certificate subject to DNS and certificate authority limits.

The launcher checks that `/etc/caddy/Caddyfile` matches the running config
at `127.0.0.1:2019`. It validates the proposed route, backs up the Caddyfile,
and gracefully reloads it. It restores the file if the reload command fails.
It only manages the block between the GitQuest markers. If your service
uses another Caddyfile, specify `CADDYFILE=/path/to/Caddyfile ./run.sh host`.
A mismatch or disabled admin endpoint stops automatic integration. In that
case review the printed block against your actual configuration before
adding it through your normal Caddy management process.

The final HTTPS check goes through host Caddy locally. Also check the
printed URL from another network. If certificate issuance is delayed,
inspect `journalctl -u caddy -n 80 --no-pager`. Existing applications
should keep their own routes. The script does not edit firewall rules.

### Local use and shutdown

Use `./run.sh local` for Docker only. It leaves host Caddy unchanged, so
an already configured route stays public. Inspect the loopback address
with `docker compose port caddy 8080`. Before retiring a published
deployment, remove only its marked block from the host Caddyfile, validate
and reload Caddy, then run `./run.sh stop`. This avoids leaving a route
pointing at a port that a different process might later use.

Progress lives in browser storage for each origin. A changed URL or port
starts a separate progress history. For a consistent local URL, use an
available port of your choice, for example `LOCAL_PORT=49152 ./run.sh local`.
A busy port falls back to automatic assignment. Use a distinct `COMPOSE_PROJECT_NAME`
for each simultaneous copy of the stack.

The Docker build uses Nitro's Node preset. The original Vercel build and
development commands still work as before. The named volume keeps server
attestations under `/app/data`. No provider credentials are included. The
optional xAI integration requires its existing credentials and owner
verification. Review authentication and the key-reveal feature before
adding secrets to a public deployment. To provide runtime variables, use
a private, ignored `compose.override.yaml` with an `env_file` under
`services.app`. Never put keys in the image or client-side variables.
