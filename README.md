# Git Mastery

Interactive Git practice in the browser. Work through 100 scenarios from fundamentals to expert topics in a terminal, with a live commit graph and a goal checklist.

## What’s inside

- In-browser Git engine (objects, refs, index, merge, rebase, remotes)
- Curriculum of 100 practical scenarios
- Labs, drills, and a free practice sandbox
- Progress stored in the browser

## Deploy on Oracle Cloud with Docker and Caddy

Use the `main` branch for new installations and updates. If Caddy already
serves your other sites on ports 80 and 443, **no new Oracle Cloud ingress
rules are needed**. Keep the Docker port closed to the internet.

```text
Browser → Host Caddy (HTTPS on 443)
        → 127.0.0.1:<automatically selected port>
        → Docker Caddy → GitQuest app (internal port 8080)
```

### Prerequisites

- A Linux VM with a public IPv4 address, Git, Docker, Compose v2.20.2 or
  newer, Python 3 and curl.
- A running host Caddy service with working public HTTPS and certificate
  validation. The launcher uses the Caddy CLI, the local admin endpoint
  at `127.0.0.1:2019` and `/etc/caddy/Caddyfile`.
- Permission to run Docker, write the host Caddyfile and reload Caddy.

### Update an existing deployment

Run these commands in the **same checkout** on the VM, including when
migrating from the former `docker-caddy` branch. Keep the same Compose
project name so the launcher updates the existing containers.

```sh
git switch main
git pull --ff-only origin main
./run.sh host
```

If the checkout only tracks the old branch, first run
`git remote set-branches --add origin main` and `git fetch origin main`.

### First installation

```sh
git clone --branch main https://github.com/Rahul101112/git-mastery.git
cd git-mastery
./run.sh host
```

### Find your public URL

After checking HTTPS through host Caddy, the launcher prints a line like
this one. Your actual hostname contains your VM's IPv4 address.

```text
GitQuest URL: https://gitquest.203-0-113-42.sslip.io
```

Open the printed URL from another network to verify public access. The
launcher checks locally, so it cannot verify Oracle's external firewall.

The launcher detects the outbound IPv4 address through api.ipify.org.
If the VM uses a NAT gateway or proxy, set `PUBLIC_IP` to the instance's
actual public address. Replace the example address below.

```sh
PUBLIC_IP=203.0.113.42 ./run.sh host
```

The free sslip.io DNS service resolves the hostname directly to the
embedded IP. Use a reserved Oracle public IP to keep the URL stable.
Host Caddy obtains and renews the certificate, subject to DNS availability
and certificate authority limits.

### What the launcher changes

- Docker reuses GitQuest's loopback port when possible. Otherwise it assigns
  a free port and records it in `.gitquest-local-port`. Updating from the old
  public high-port deployment removes that public Docker mapping.
- The [host integration script](scripts/host-caddy.py) compares the Caddyfile
  with the running configuration, validates the proposed route, backs up
  the file and gracefully reloads Caddy. It manages only the marked GitQuest
  block and restores the previous file if the reload command fails.
- Docker starts before the host configuration check. If the configurations
  differ or the admin endpoint is unavailable, the containers may be healthy
  while the public route is still missing. Review the printed route with
  your normal Caddy management process. For a different configuration path,
  use `CADDYFILE=/path/to/Caddyfile ./run.sh host`.

## Operations and troubleshooting

| Task | Command |
| --- | --- |
| Check container health and port mappings | `docker compose ps` |
| Find the loopback address | `docker compose port caddy 8080` |
| Test the app directly on the VM | `curl -fsS -o /dev/null -w '%{http_code}\n' "http://$(docker compose port caddy 8080)/"` |
| Read container logs | `docker compose logs --tail 100 app caddy` |
| Investigate host TLS or routing errors | `journalctl -u caddy -n 80 --no-pager` |

The published Docker address should begin with `127.0.0.1:`. If the local
test returns 200 but HTTPS fails, check the hostname's DNS record, the host
Caddy logs and the existing HTTPS ingress rules. Leave the high port closed.

**To retire a public deployment**, remove only the block between
`# BEGIN git-mastery managed site` and `# END git-mastery managed site` in
the host Caddyfile. Validate and reload host Caddy before running
`./run.sh stop`. This prevents a stale route from sending requests to
another process that later uses the same port.

## Run locally

For Docker without changing host Caddy, run `./run.sh local` and open the
printed local URL on that machine. An existing host route stays public.
To request a specific port, use `LOCAL_PORT=49152 ./run.sh local`. A busy
port falls back to automatic selection.

For development with Node.js 24 and npm, run the following from the project
directory and open [localhost:8080](http://localhost:8080).

```sh
npm ci
npm run dev
```

Docker uses Nitro's Node server preset. The default build retains the
Vercel preset.

## Progress and optional credentials

Progress is stored in the browser for each origin. Changing the hostname,
scheme or port gives the browser a separate progress history.

The Docker volume at `/app/data` stores server attestations. No provider
credentials are included. The optional xAI integration requires credentials
and owner verification. Review authentication and the key-reveal feature
before enabling it publicly. Supply server variables through an `env_file`
under `services.app` in the ignored `compose.override.yaml`. Keep the
credential file out of Git, the image and client-side variables.
