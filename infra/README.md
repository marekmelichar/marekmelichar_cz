# Infrastructure: Contabo VPS (shared with notes, cyklo)

This site deploys **the same way as `notes` and `brno-cycle-explorer`** on the existing VPS (`62.84.190.4`):

```
GitHub (master) ─CI─▶ build image ─push─▶ ghcr.io/marekmelichar/marekmelichar_cz/web:<sha>
        └─ssh "deploy <sha>" (forced-command key)─▶ VPS hook (VPS-manager repo)
                                                    └─ docker compose pull && up -d  (/home/deploy/marekmelichar)

Internet ─▶ edge-nginx + certbot (nettio-platform repo, :80/:443, TLS + HSTS)
              └─ edge network ─▶ marekmelichar-web:8080  (this repo's image, infra/web/nginx.conf)
                                   ├─ marekmelichar.cz          → cs build
                                   ├─ marekmelichar.com         → en build
                                   ├─ www.*                     → 301 to apex
                                   ├─ preview.*                 → same build, basic auth, noindex
                                   └─ mta-sts.*                 → mail policy (infra/dns/mta-sts.txt)
DNS: Cloudflare (infra/dns)        Mail: Migadu (no mail runs on the VPS)
```

| Where                             | What                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `Dockerfile`                      | Multi-stage: Astro build → `nginx-unprivileged`                                                       |
| `infra/web/nginx.conf`            | Host routing, clean URLs, caching, 404, preview auth, MTA-STS. Tested locally against the real build. |
| `infra/web/security-headers.conf` | CSP and other headers (HSTS comes from edge-nginx)                                                    |
| `docker-compose.prod.yml`         | Compose project `marekmelichar`, joins the external `edge` network                                    |
| `.github/workflows/deploy.yml`    | verify → image → hook → optional live check                                                           |
| **nettio-platform** repo          | `nginx/sites/marekmelichar.conf` + certificates (step 2)                                              |
| **VPS-manager** repo              | `remote/marekmelichar-deploy-hook.sh` + key setup (step 1)                                            |

## 1. VPS-manager: deploy hook and key

Copy the cyklo setup, because it has the same shape (one compose file, `IMAGE_TAG` in `.env`):

1. `remote/cyklo-deploy-hook.sh` → `remote/marekmelichar-deploy-hook.sh`, then change:

   | Setting                           | cyklo                               | marekmelichar                       |
   | --------------------------------- | ----------------------------------- | ----------------------------------- |
   | GitHub repo                       | `marekmelichar/brno-cycle-explorer` | `marekmelichar/marekmelichar_cz`    |
   | Branch whose head may be deployed | `main`                              | **`master`**                        |
   | Compose dir / project             | `~/cyklo` / `cyklo`                 | `~/marekmelichar` / `marekmelichar` |
   | Files fetched from the commit     | `docker-compose.prod.yml`           | `docker-compose.prod.yml` (same)    |

2. New deploy key:

   ```bash
   ssh-keygen -t ed25519 -N "" -C "marekmelichar-deploy" -f marekmelichar_deploy
   ```

   Add the public key to `/home/deploy/.ssh/authorized_keys` with the same forced-command options as the cyklo key, pointing at `~/deploy-hooks/marekmelichar-deploy-hook.sh`.
3. GitHub → this repo → Settings → Secrets → **`MAREKMELICHAR_DEPLOY_KEY`** = the private key. Then delete the local copy.

## 2. nettio-platform: edge-nginx site and certificates

Copy `nginx/sites/cyklo.conf` → `nginx/sites/marekmelichar.conf` and adapt:

- **`server_name`s** (each needs a certificate):
  - `marekmelichar.cz`, `www.marekmelichar.cz`, `preview.marekmelichar.cz`, `mta-sts.marekmelichar.cz`
  - the same four for `.com`
- **Upstream** `http://marekmelichar-web:8080` with Docker DNS re-resolution, as cyklo does (`resolver 127.0.0.11` + variable `proxy_pass`).
- **Pass the original host** with `proxy_set_header Host $host;`. The container routes by hostname, and unknown hosts get a 404.
- **Keep the HTTP→HTTPS redirect, ACME passthrough, TLS settings and HSTS** exactly as in the other sites. The container sets every other header.
- **Bodies are tiny**, so no `client_max_body_size` is needed.

**Certificates need DNS first**, so issue them in two batches:

| When          | Hostnames                                               | DNS at that moment                          |
| ------------- | ------------------------------------------------------- | ------------------------------------------- |
| Now (preview) | `preview.marekmelichar.cz`, `preview.marekmelichar.com` | Add A records at Websupport → `62.84.190.4` |
| Cutover       | apex, `www`, `mta-sts` for both domains                 | Cloudflare zones from `infra/dns/`          |

Add each `server` block only once its certificate exists, so `nginx -t` doesn't fail on a missing certificate file.

## 3. On the VPS (one time)

```bash
mkdir -p /home/deploy/marekmelichar && cd /home/deploy/marekmelichar
```
Preview password file. `htpasswd` prompts for the password, so it stays out of shell history. The nginx user in the image is UID 101:

```bash
htpasswd -cB preview.htpasswd marek && sudo chown 101:101 preview.htpasswd && sudo chmod 400 preview.htpasswd
```
(No `htpasswd` on the host? Use `docker run --rm -it httpd:2.4-alpine htpasswd -nB marek > preview.htpasswd`.)

The `edge` network already exists (nettio-platform owns it). The hook writes `.env` with `IMAGE_TAG` on every deploy.

## 4. GitHub (one time)

- **After the first image push**, make the package public: GitHub → Packages → `marekmelichar_cz/web` → Package settings → Change visibility → Public. The other projects do the same, so the VPS needs no registry login.
- **Optional:** variable `HEALTHCHECK_URLS` = `https://marekmelichar.cz/ https://marekmelichar.com/`, **after** the DNS cutover.

## 5. Deploy, roll back

| Action                | How                                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Deploy                | Merge to `master` (or _Actions → Build and Deploy → Run workflow_)                                                                                                                         |
| Roll back (normal)    | `git revert` the bad commit and push. The hook only deploys the head of `master`.                                                                                                          |
| Roll back (emergency) | On the VPS: set `IMAGE_TAG=<older sha>` in `~/marekmelichar/.env`, then `docker compose -f docker-compose.prod.yml up -d`                                                                  |
| Logs                  | `docker logs marekmelichar-web`                                                                                                                                                            |
| Local image test      | `docker build -t mm-web . && docker run --rm -p 8080:8080 -v $PWD/preview.htpasswd:/etc/nginx/secrets/preview.htpasswd:ro mm-web`, then `curl -H 'Host: marekmelichar.cz' localhost:8080/` |

## 6. Preview before go-live

<https://preview.marekmelichar.cz> and <https://preview.marekmelichar.com> serve **the same image as production**, behind basic auth, with `noindex` and `Cache-Control: private, no-store`.

- The CZ/EN switch and `canonical`/`hreflang` point at the production domains on purpose, because the HTML is exactly what goes live. Open the other preview host directly.

Go-live checklist:

- [ ] All pages in both languages, on desktop and phone, in light and dark mode
- [ ] Contact details, email and phone links
- [ ] Old URL redirects: `/kontakt/` → `/kontakt`
- [ ] Unknown URL shows the styled 404 page
- [ ] Headers: `curl -sI -u marek https://preview.marekmelichar.cz/`

**After launch:** keep the preview hosts as staging, or remove their `server_name`s from the edge config and their DNS records.

## 7. Verify after the DNS cutover

- <https://www.ssllabs.com/ssltest/> → A+
- <https://securityheaders.com> → A+
- <https://internet.nl> → web + mail 100 %
- `curl -s https://mta-sts.marekmelichar.cz/.well-known/mta-sts.txt`
