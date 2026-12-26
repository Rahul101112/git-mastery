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

### Oracle Cloud with direct HTTPS

Use a Linux VM with a public IPv4 address, Docker Compose v2.20.2 or
newer and curl. Allow inbound **TCP 80 and 443** in both the Oracle
subnet security list or network security group and the VM firewall.
Leave the application port closed. Confirm the VM accepts connections
on these ports and keep existing SSH access.

If upgrading from the Quick Tunnel version, run these commands **in the
existing checkout before updating**. The first removes only the old tunnel.

```sh
docker compose --profile public rm -sf tunnel
git pull --ff-only origin docker-caddy
./run.sh
```

For a fresh checkout of the `docker-caddy` branch, just run `./run.sh`.
It queries api.ipify.org for the outbound IPv4 address. If the VM uses a
NAT gateway or a proxy, set the actual public IPv4 from Oracle's instance
page instead. Replace this example address with yours.

```sh
PUBLIC_IP=203.0.113.42 ./run.sh
```

For that example the hostname is `gitquest.203-0-113-42.sslip.io`.
The free sslip.io DNS service points it directly to the embedded address.
The hostname exposes your IP and depends on that DNS service. Use a
reserved Oracle public IP to keep the URL stable across instance changes.
Public certificate issuance depends on DNS, inbound connectivity and CA
rate limits. Caddy handles HTTPS redirects, certificate issuance and renewal.
The `caddy-data` volume keeps the certificate and private key across restarts.

The launcher waits for a trusted HTTPS response from Caddy on this machine.
Also test the printed link from a different network. If issuance takes longer,
Caddy keeps retrying. Check `docker compose logs --tail 100 caddy`.
Use `./run.sh` for upgrades so the public Compose configuration stays enabled.
Use `./run.sh stop` to stop the stack while preserving volumes.

### Local use and existing web servers

Only Caddy publishes ports. Docker automatically chooses a free loopback
port for its local HTTP listener. The Node application uses port 8080
on the Compose network. Run `./run.sh local` for local access only.
Use `docker compose port caddy 8080` to retrieve the assigned address.

If another web server owns 80 or 443, leave it running. Use local mode
and add the hostname to that server. For example, with an existing Caddy
on the host, pick a free loopback port and keep it stable with
`LOCAL_PORT=49152 ./run.sh local`. Add this site block to the host Caddy
configuration with your actual address and port, then validate and reload it.

```caddyfile
gitquest.203-0-113-42.sslip.io {
    reverse_proxy 127.0.0.1:49152
}
```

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
