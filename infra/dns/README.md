# DNS — marekmelichar.cz / marekmelichar.com

Target DNS for the move from Websupport to **Cloudflare DNS + Contabo VPS + Migadu**.

| File                     | Purpose                                                                     |
| ------------------------ | --------------------------------------------------------------------------- |
| `marekmelichar.cz.zone`  | Czech site + primary mail domain                                            |
| `marekmelichar.com.zone` | English site + Migadu alias domain                                          |
| `render.sh`              | Fills placeholders → `out/*.zone` (git-ignored)                             |
| `mta-sts.txt`            | MTA-STS policy served at `https://mta-sts.<domain>/.well-known/mta-sts.txt` |

## Placeholders

| Placeholder                                      | Where to get it                                                        |
| ------------------------------------------------ | ---------------------------------------------------------------------- |
| `__VPS_IPV4__` / `__VPS_IPV6__`                  | Contabo panel (IPv6: make sure it is enabled on the VPS: `ip -6 addr`) |
| `__MIGADU_VERIFY_CZ__` / `__MIGADU_VERIFY_COM__` | Migadu → Domains → _domain_ → DNS Configuration                        |
| `__MTASTS_ID__`                                  | Auto (timestamp). Bump whenever `mta-sts.txt` changes                  |

## Steps

1. **Migadu**: add `marekmelichar.cz` (primary) and `marekmelichar.com` (alias domain), then copy the verification codes.
2. **Render**:

   ```bash
   VPS_IPV4=... VPS_IPV6=... MIGADU_VERIFY_CZ=... MIGADU_VERIFY_COM=... ./infra/dns/render.sh
   ```
3. **Cloudflare**: _Add a domain_ → _Import DNS records_ → upload `out/<domain>.zone`.
   - **Uncheck** "Proxy imported DNS records". Everything stays DNS-only (grey cloud).
   - Check the imported list against the zone file.
4. **Caddy**: the MTA-STS policy is already served by `infra/caddy/Caddyfile`. Copy `mta-sts.txt` to `/srv/sites/mta-sts/.well-known/mta-sts.txt` on the VPS (see `infra/README.md`).
5. **Websupport**: change the nameservers to the two that Cloudflare assigns. For .cz, the change goes through CZ.NIC and usually takes effect within an hour.
6. **Cloudflare → DNS → Settings → Enable DNSSEC**, then add the DS record at the registrar.
7. **Verify** (wait for the NS change to propagate first):

   ```bash
   for d in marekmelichar.cz marekmelichar.com; do dig +short NS $d; dig +short MX $d; dig +short TXT _dmarc.$d; done
   ```

   - Migadu panel → _Verify DNS_ shows all green
   - <https://internet.nl> (web + mail tests), <https://www.mail-tester.com>, <https://www.ssllabs.com/ssltest/>

## After cutover

- **Two weeks later**: if the TLS-RPT reports are clean, set `mode: enforce` in `mta-sts.txt` and bump `_mta-sts` id.
- **Four weeks later**: if the DMARC reports are clean, change `p=quarantine` to `p=reject`.
- **Optional**: once everything works, enable the Cloudflare proxy (orange cloud) for `@` and `www` only. Set SSL mode to _Full (strict)_ and restrict ports 80/443 on the VPS to Cloudflare IP ranges. Never proxy `mta-sts`.

## Records intentionally NOT carried over from Websupport

Dropped on purpose. Both domains currently have these:

| Record                                                  | Reason                                                                       |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `spf2.0/pra …`                                          | Obsolete Sender ID                                                           |
| `v=spf1 a mx include:_spf.m1.websupport.sk ?all`        | Replaced by the Migadu SPF with `-all`                                       |
| `mailin1`, `mailin2`, `mail`, `imap`, `smtp`, `webmail` | Websupport mail hosts. Clients now use `imap.migadu.com` / `smtp.migadu.com` |
| `mail._domainkey`                                       | Websupport DKIM key                                                          |
| `autodiscover` CNAME → `web.prod.bts.websupport.sk`     | Replaced by `autoconfig` + SRV records                                       |
| `ftp`                                                   | Not needed. Deploys go over SSH/rsync                                        |

> imapsync still needs the old IMAP server **after** the cutover. Use the
> Websupport hostname directly (`m1-u5-ing.websupport.sk`, currently 45.13.137.116)
> rather than `imap.marekmelichar.cz`, which will no longer exist.
