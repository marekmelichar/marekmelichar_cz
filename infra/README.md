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
| **VPS-manager** repo              | `remote/marekmelichar-deploy-{hook,setup}.sh`, branch `site/marekmelichar` (step 1)                   |
| **nettio-platform** repo          | `nginx/sites/marekmelichar-preview.conf` (now) + `marekmelichar.conf` (at cutover) (step 2)           |

## 1. VPS-manager: deploy hook and key (branch `site/marekmelichar`)

Copied from the cyklo hook. It deploys only the head of **`master`** (this repo's default branch), allows only `ghcr.io/marekmelichar/marekmelichar_cz/web:${IMAGE_TAG}`, and refuses to run without `~/marekmelichar/preview.htpasswd`. It was rehearsed with stubs against this repo's real `docker-compose.prod.yml`.

Follow the header of `remote/marekmelichar-deploy-setup.sh`:

1. Generate the key `marekmelichar-github-deploy` on your machine. Put the private key in this repo's secret **`MAREKMELICHAR_DEPLOY_KEY`** and paste the public key into the setup script.
2. Create the preview login. `htpasswd` prompts for the password, so it never appears on a command line. The file is mode 644 because the container's nginx user (UID 101) reads it through a bind mount:

   ```bash
   ssh -t deploy@62.84.190.4 'mkdir -p ~/marekmelichar && docker run --rm -it httpd:2.4-alpine htpasswd -nB marek > ~/marekmelichar/preview.htpasswd && chmod 644 ~/marekmelichar/preview.htpasswd'
   ```
3. Copy the hook to `~/deploy-hooks/` and run the setup script. The exact commands are in its header.

## 2. nettio-platform: edge sites and certificates

These are own domains, not `*.nettio.eu`, so **DNS must point at the VPS before each certificate**. nginx also refuses a site file whose certificate doesn't exist yet. Hence two branches:

| Branch                       | Site file                    | Names                                   | Certificate (`certbot/new-cert.sh <email> …`)                                     | Merge + `./deploy.sh`                                |
| ---------------------------- | ---------------------------- | --------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `site/marekmelichar-preview` | `marekmelichar-preview.conf` | `preview.marekmelichar.{cz,com}`        | `preview.marekmelichar.cz preview.marekmelichar.com`                              | After the preview A/AAAA records exist at Websupport |
| `site/marekmelichar`         | `marekmelichar.conf`         | apex, `www`, `mta-sts` for both domains | `marekmelichar.cz www.marekmelichar.cz mta-sts.marekmelichar.cz`, same for `.com` | At the DNS cutover                                   |

Both proxy to `marekmelichar-web:8080` with the platform's `proxy.conf` (original `Host` header), `tls.conf` (HSTS) and `X-Frame-Options`, the same as `cyklo.conf`. The edge + container chain was rehearsed locally with the platform's real `nginx.conf`, snippets and dummy certificates.

## 3. Rollout order

The full order with rollback is in VPS-manager `docs/ARCHITECTURE.md` ("marekmelichar.cz / marekmelichar.com"):

1. Key, secret, password file, hook (step 1).
2. Websupport DNS: `preview.marekmelichar.cz` and `preview.marekmelichar.com` → A `62.84.190.4`, AAAA `2a02:c207:2291:4825::1`. The live site isn't affected.
3. Preview certificate, then merge and deploy `site/marekmelichar-preview`.
4. Merge this repo's PR to `master`. That's the first automatic deploy. Then make the GHCR package public (step 4).
5. Review on the preview hosts (step 6). Then do the DNS and mail cutover (`infra/dns/README.md`), issue the production certificates, and merge and deploy `site/marekmelichar`.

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
