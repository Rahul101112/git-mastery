"""Add one managed site to an existing Caddyfile without restarting Caddy."""
import json
import os
import ipaddress
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

BEGIN = "# BEGIN git-mastery managed site"
END = "# END git-mastery managed site"


def adapt(path):
    return json.loads(subprocess.check_output([
        "caddy", "adapt", "--config", str(path), "--adapter", "caddyfile"
    ]))


def live_config():
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open("http://127.0.0.1:2019/config/", timeout=5) as response:
        return json.load(response)


def install(path, host, port):
    if not re.fullmatch(r"gitquest\.[0-9-]+\.sslip\.io", host) or not 1024 <= port <= 65535:
        raise SystemExit("Invalid GitQuest hostname or port.")
    block = f"{BEGIN}\n{host} {{\n\treverse_proxy 127.0.0.1:{port}\n}}\n{END}"
    print(f"Host Caddy route for {path}:\n{block}", flush=True)
    if not path.is_file() or path.is_symlink() or not shutil.which("caddy"):
        raise SystemExit("Caddyfile or caddy binary unavailable. No host changes made.")
    original = path.read_bytes()
    text = original.decode()
    if BEGIN in text or END in text:
        if text.count(BEGIN) != 1 or text.count(END) != 1 or text.index(BEGIN) >= text.index(END):
            raise SystemExit("Ambiguous GitQuest markers. No host changes made.")
        start, end = text.index(BEGIN), text.index(END) + len(END)
        updated = text[:start] + block + text[end:]
    else:
        if host in text:
            raise SystemExit("This hostname already exists outside GitQuest's block.")
        updated = text + "\n\n" + block + "\n"

    current = adapt(path)
    if host in json.dumps(current) and host not in text:
        raise SystemExit("This hostname is already configured in an imported file.")
    if current != live_config():
        raise SystemExit("Running Caddy differs from this Caddyfile. No host changes made.")
    if updated == text:
        return
    with tempfile.TemporaryDirectory(dir=path.parent, prefix=".gitquest-") as tmp:
        staged = Path(tmp) / "Caddyfile"
        # Keep relative imports rooted beside the real Caddyfile.
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".gitquest-", suffix=".tmp") as candidate:
            candidate.write(updated.encode())
            candidate.flush()
            config = adapt(candidate.name)
        if config == current:
            raise SystemExit("The new route did not change the configuration.")
        subprocess.run(["caddy", "validate", "--config", "-"],
                       input=json.dumps(config).encode(), check=True)
        if path.read_bytes() != original or live_config() != current:
            raise SystemExit("Caddy configuration changed during validation. Retry.")
        stat = path.stat()
        backup_dir = Path(tempfile.mkdtemp(prefix="gitquest-backup-", dir=path.parent))
        backup = backup_dir / "Caddyfile"
        shutil.copy2(path, backup)
        print(f"Caddyfile backup: {backup}", flush=True)
        staged.write_bytes(updated.encode())
        os.chown(staged, stat.st_uid, stat.st_gid)
        shutil.copystat(path, staged)
        os.replace(staged, path)
        try:
            subprocess.run(["caddy", "reload", "--config", str(path),
                            "--adapter", "caddyfile"], check=True)
        except (OSError, subprocess.CalledProcessError):
            os.chown(backup, stat.st_uid, stat.st_gid)
            os.replace(backup, path)
            raise SystemExit("Reload failed. Restored the previous Caddyfile.")


if __name__ == "__main__":
    ip = ipaddress.IPv4Address(sys.argv[1])
    if not ip.is_global or ip.is_multicast:
        raise SystemExit("PUBLIC_IP must be a public IPv4 address.")
    host = "gitquest." + str(ip).replace(".", "-") + ".sslip.io"
    path = Path(os.environ.get("CADDYFILE", "/etc/caddy/Caddyfile")).absolute()
    try:
        install(path, host, int(sys.argv[2]))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        raise SystemExit(f"Cannot configure host Caddy: {error}")
