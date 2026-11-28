# Infrastructure: Contabo VPS

```
GitHub (master) ──CI──▶ build cs + en ──rsync/SSH──▶ VPS /srv/sites/marekmelichar/releases/<id>
                                                      └─ current ─▶ releases/<id>   (atomic symlink)
Internet ──▶ Caddy (Docker, :80/:443, auto-TLS, HTTP/3)
              ├─ marekmelichar.cz   → current/cs
              ├─ marekmelichar.com  → current/en
              ├─ www.*              → 301 to apex
              └─ mta-sts.*          → /srv/sites/mta-sts
DNS: Cloudflare (infra/dns)        Mail: Migadu (no mail runs on the VPS)
```

| Path                | What                                                   |
| ------------------- | ------------------------------------------------------ |
| `caddy/Caddyfile`   | All sites, security headers, caching, 404 handling     |
| `caddy/compose.yml` | Hardened Caddy container                               |
| `deploy/release.sh` | Activate / roll back / list releases (runs on the VPS) |
| `dns/`              | Cloudflare zone files + MTA-STS policy                 |

## 1. One-time VPS setup (Ubuntu 24.04 LTS / Debian 12)

Run as root on a fresh VPS. **Take a Contabo snapshot first.**

```bash
apt update && apt full-upgrade -y
apt install -y ca-certificates curl rsync ufw unattended-upgrades
dpkg-reconfigure -plow unattended-upgrades
```

Docker (official repository):

```bash
curl -fsSL https://get.docker.com | sh
```

Users: `marek` for administration (sudo + docker), `deploy` for CI only (no sudo, no docker):

```bash
adduser --disabled-password --gecos "" marek && usermod -aG sudo,docker marek
adduser --disabled-password --gecos "" deploy
install -d -m 700 -o marek -g marek /home/marek/.ssh
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
```
Put your personal public key into `/home/marek/.ssh/authorized_keys` and the CI public key (step 3) into `/home/deploy/.ssh/authorized_keys`; `chmod 600` both. Set a sudo password with `passwd marek`.

SSH hardening: **test login as `marek` in a second terminal before closing the root session.**

```bash
cat > /etc/ssh/sshd_config.d/10-hardening.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
AllowUsers marek deploy
MaxAuthTries 3
X11Forwarding no
EOF
sshd -t && systemctl reload ssh
```

Firewall: allow only SSH, HTTP and HTTPS (TCP + UDP for HTTP/3):

```bash
ufw default deny incoming && ufw default allow outgoing
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp
ufw enable
```

Brute-force protection (CrowdSec with nftables bouncer):

```bash
curl -s https://install.crowdsec.net | sh
apt install -y crowdsec crowdsec-firewall-bouncer-nftables
```

Directories:

```bash
install -d -m 755 -o deploy -g deploy /srv/sites/marekmelichar/releases
install -d -m 755 -o marek -g marek /srv/infra /srv/sites/mta-sts/.well-known
```

## 2. Caddy

From your machine:

```bash
scp infra/caddy/Caddyfile infra/caddy/compose.yml marek@<vps>:/srv/infra/
scp infra/dns/mta-sts.txt marek@<vps>:/srv/sites/mta-sts/.well-known/mta-sts.txt
```
On the VPS:

```bash
cd /srv/infra && echo "ACME_EMAIL=marek@marekmelichar.cz" > .env && docker compose up -d && docker compose logs -f
```
Caddy requests certificates as soon as DNS points at the VPS. Until then it logs ACME errors, which is expected.

After editing the Caddyfile: `docker compose exec caddy caddy reload -c /etc/caddy/Caddyfile`.

## 3. CI deploy key and GitHub settings

```bash
ssh-keygen -t ed25519 -N "" -C "github-actions-deploy" -f deploy_key
ssh-keyscan -t ed25519 <vps-host>          # → DEPLOY_KNOWN_HOSTS
```

GitHub → Settings → Environments → **production**:

| Kind     | Name                 | Value                                                                              |
| -------- | -------------------- | ---------------------------------------------------------------------------------- |
| Secret   | `DEPLOY_SSH_KEY`     | contents of `deploy_key` (private)                                                 |
| Secret   | `DEPLOY_HOST`        | VPS IP or hostname                                                                 |
| Secret   | `DEPLOY_KNOWN_HOSTS` | `ssh-keyscan` output                                                               |
| Variable | `HEALTHCHECK_URLS`   | `https://marekmelichar.cz/ https://marekmelichar.com/` (set after the DNS cutover) |

`deploy_key.pub` → `/home/deploy/.ssh/authorized_keys`. Then delete the local private key.

Optional: under the environment, add _Required reviewers_ for a manual approval step before production.

## 4. Deploy, roll back, inspect

| Action        | How                                                                       |
| ------------- | ------------------------------------------------------------------------- |
| Deploy        | Push / merge to `master`                                                  |
| Redeploy      | Actions → Deploy → Run workflow                                           |
| Roll back     | Actions → Deploy → Run workflow → `rollback: previous` (or a release id)  |
| On the server | `SITE_DIR=/srv/sites/marekmelichar bash release.sh list \| rollback [id]` |

## 5. Before the DNS cutover: test the VPS directly

```bash
curl -sk --resolve marekmelichar.cz:443:<vps-ip> https://marekmelichar.cz/ | head
```
(`-k` is needed until Caddy has a real certificate.)

## 6. Backups and monitoring

- **Site content** is reproducible from Git, so it needs no backup.
- **Back up**: `/srv/infra` (config + `.env`) and the `caddy_data` volume (certificates, which can be re-issued but are rate-limited). Use `restic` to Hetzner Storage Box or Backblaze B2 on a daily timer.
- **Monitoring**: external uptime and certificate-expiry checks (Better Stack / UptimeRobot), or Uptime Kuma bound to `127.0.0.1` behind Caddy.

## 7. Verify security

- <https://www.ssllabs.com/ssltest/> → A+
- <https://securityheaders.com> → A+
- <https://internet.nl> → web + mail 100 %
- `nmap -Pn <vps-ip>` from outside → only 22, 80, 443 open
