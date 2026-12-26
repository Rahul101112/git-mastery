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

Use Docker with Compose v2.20.2 or newer and a POSIX shell. From the checkout:

```sh
./run.sh
```

The launcher builds the production Node server, waits for the app and Caddy
to be healthy, then prints the local URL and a temporary public HTTPS URL.
Docker assigns an available loopback port to Caddy. The app and the tunnel
listener stay on the Compose network. No host ports 80 or 443 are needed.

| Command | Result |
| --- | --- |
| `./run.sh local` | Stop sharing and run locally on an automatically allocated port |
| `./run.sh` | Start a new public Cloudflare Quick Tunnel |
| `./run.sh stop` | Stop this stack and remove its containers, keeping the data volume |
| `docker compose port caddy 8080` | Look up the current local address |
| `docker compose --profile public logs -f` | Follow application, proxy and tunnel logs |

The host must be running. Quick Tunnels require outbound HTTPS and TCP 7844.
Cloudflare terminates TLS and sends traffic over the tunnel to Caddy. Anyone
with the URL can access the app. The URL changes when you restart the tunnel.
If the tunnel fails, the local site stays available. For a stable public
address, configure a named Cloudflare Tunnel with a hostname you control,
enforce HTTPS at the edge and route to `http://caddy:8081` on this network.

Progress lives in browser storage for each origin. A changed URL or port
starts a separate progress history. For a consistent local URL, use an
available port of your choice, for example `LOCAL_PORT=49152 ./run.sh local`.
Docker will fail if that port is taken. Use a distinct `COMPOSE_PROJECT_NAME`
for each simultaneous copy of the stack.

The Docker build uses Nitro's Node preset. The original Vercel build and
development commands still work as before. The named volume keeps server
attestations under `/app/data`. No provider credentials are included. The
optional xAI integration requires its existing credentials and owner
verification. Review authentication and the key-reveal feature before
adding secrets to a public deployment. To provide runtime variables, use
a private, ignored `compose.override.yaml` with an `env_file` under
`services.app`. Never put keys in the image or client-side variables.
