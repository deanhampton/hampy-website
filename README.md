# Hampy Website

The website for **Hampy Sparkle Tea** (www.hampytea.com), rebuilt as a plain static site from the original Duda/Thryv version.

No build step: every page is a ready-to-serve HTML file.

## Structure

| Path | Page |
| --- | --- |
| `index.html` | Home |
| `fermented-tea-story/` | Vision |
| `white-tea-sparkle/` | White Diamond |
| `ruby-tea-flavor/` | Red Ruby |
| `emerald-tea-refresh/` | Green Emerald |
| `onyx-tea-blend/` | Black Onyx |
| `tea-tasting-contact/` | Contact Us |
| `about-us/` | About Us |
| `t/tou-and-privacy/` | Terms of Use & Privacy Policy |
| `404.html` | Not-found page |

The URLs match the old site exactly, so links already out there — including the QR codes printed on the cans — keep working.

- `css/site.css` — all styling (brand colours are at the top)
- `js/site.js` — mobile menu
- `images/` — web-optimised images (about 18 MB)
- `audio/` — the four flavour songs (AAC)
- `source-assets/` — full-size originals downloaded from the old site. Kept locally only (git-ignored, ~370 MB).

The header and footer are repeated in each page, so a menu or footer change needs to be made in all of them.

## Preview locally

```bash
python3 -m http.server 8420
```

Then open http://localhost:8420.

## Before going live

- [x] Choose a host: a Hetzner Cloud server (see Hosting below).
- [ ] Point the `hampytea.com` domain at the server (Hosting, "Launch").
- [ ] Publish Hampy’s Terms of Use and Privacy Policy (the page is currently a placeholder). Name GoatCounter in it.
- [ ] Switch the links in the Apps Script emails from the GitHub preview to www.hampytea.com.

## Hosting

The site runs on a small Hetzner Cloud server (Ubuntu 24.04) with [Caddy](https://caddyserver.com),
which serves the files and gets the HTTPS certificate on its own.

| File | What it does |
| --- | --- |
| `server/cloud-init.yaml` | First-boot setup: Caddy, firewall (SSH and web only), nightly security updates, the `deploy` user |
| `server/Caddyfile` | Caddy config (`/etc/caddy/Caddyfile`): clean addresses like `/order`, the 404 page, headers |
| `server/setup-keys.sh` | One-time keys on Dean's Mac: server sign-in key, GitHub deploy key, Hetzner token |
| `.github/workflows/deploy.yml` | Every push to `main` sends the site to `/srv/hampy/site` |
| `scripts/build-site.sh` | Copies the public files into `_site/` (used by the deploy and the preview) |

The deploy needs the secret `HAMPY_DEPLOY_KEY` and the repository variables `DEPLOY_HOST`
(the server's IP address) and `DEPLOY_KNOWN_HOSTS` (`ssh-keyscan` of the server). On the server,
the deploy key may only copy files into `/srv/hampy/site` (`rrsync` in
`~deploy/.ssh/authorized_keys`).

Sign in to the server: `ssh -i ~/.ssh/hampy_server root@<server IP>`

To change the Caddy config: edit `server/Caddyfile`, then
`scp -i ~/.ssh/hampy_server server/Caddyfile root@<server IP>:/etc/caddy/Caddyfile` and
`ssh -i ~/.ssh/hampy_server root@<server IP> systemctl reload caddy`.

**Launch.** Before launch the site answers at `http://<server IP>`, hidden from search engines.
To launch: in `server/Caddyfile`, replace the "Before launch" block with the launch blocks and
send it to the server; then in Cloudflare (DNS for hampytea.com) point the `A` records for
`hampytea.com` and `www` at the server's IP, DNS only (grey cloud). Caddy gets the certificate
within a minute of the DNS change.

## Preview

Every push to `main` publishes a preview to GitHub Pages at
https://deanhampton.github.io/hampy-website/ (see `.github/workflows/preview.yml`).
The workflow rewrites root links (`/images/…`) to the `/hampy-website/` sub-path and marks
the preview `noindex`; the files in the repo stay unchanged and ready for hampytea.com.
