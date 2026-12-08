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

- [x] Choose a host: Cloudflare (see Hosting below).
- [ ] Add `www.hampytea.com` and `hampytea.com` as custom domains of the `hampy` application (Hosting, "Launch").
- [ ] Publish Hampy’s Terms of Use and Privacy Policy (the page is currently a placeholder). Name GoatCounter in it.
- [ ] Switch the links in the Apps Script emails from the GitHub preview to www.hampytea.com.

## Hosting

The site is hosted free on **Cloudflare** as a Worker that only serves static files
(Workers & Pages → the `hampy` application), connected to this GitHub repository: every push
to `main` builds and publishes it. Build settings in Cloudflare: build command
`bash scripts/build-site.sh`, deploy command `npx wrangler deploy`.

- `wrangler.jsonc` names the Worker and points it at `_site/`. It serves `/order` from
  `order/index.html` (and redirects `/order/` to `/order`), and unknown addresses get `404.html`.
- `scripts/build-site.sh` copies the public files into `_site/` (not the Apps Script, tooling or notes).
- `_headers` sets the response headers Cloudflare sends.

**Launch.** hampytea.com's DNS is already on Cloudflare. In the `hampy` application, under
Settings → Domains & Routes, add `www.hampytea.com` and `hampytea.com` as custom domains;
Cloudflare replaces the old Thryv records and sets up the certificates. Then send
`hampytea.com` to `www` with a redirect rule.

## Preview locally

```bash
python3 -m http.server 8420
```

Then open http://localhost:8420.

## Before going live

- [x] Choose a host: Cloudflare (see Hosting below).
- [ ] Add `www.hampytea.com` and `hampytea.com` as custom domains of the `hampy` application (Hosting, "Launch").
- [ ] Publish Hampy’s Terms of Use and Privacy Policy (the page is currently a placeholder). Name GoatCounter in it.
- [ ] Switch the links in the Apps Script emails from the GitHub preview to www.hampytea.com.

## Hosting

The site is hosted free on **Cloudflare Pages**, connected to this GitHub repository: every push
to `main` publishes it. Pages settings: production branch `main`, framework preset None,
build command `bash scripts/build-site.sh`, build output directory `_site`.

- `scripts/build-site.sh` copies the public files into `_site/` (not the Apps Script, tooling or notes).
- `_headers` sets the response headers Pages sends.
- `404.html` is the not-found page; Pages uses it on its own.

**Launch.** hampytea.com's DNS is already on Cloudflare. In the Pages project, under Custom
domains, add `www.hampytea.com` and `hampytea.com`; Cloudflare replaces the old Thryv records
and sets up the certificates. Then send `hampytea.com` to `www` with a redirect rule.

## Preview

Every push to `main` publishes a preview to GitHub Pages at
https://deanhampton.github.io/hampy-website/ (see `.github/workflows/preview.yml`).
The workflow rewrites root links (`/images/…`) to the `/hampy-website/` sub-path and marks
the preview `noindex`; the files in the repo stay unchanged and ready for hampytea.com.
