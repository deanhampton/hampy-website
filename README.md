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
- `google-apps-script/` — copies of the Apps Script code behind the forms (not published with the site):
  - `website-orders.gs` — home delivery orders into the Contacts and Orders sheet
  - `subscriber-list.gs` — the "Subscriber List" project: every day at 8 am Pacific it takes subscribers off the
    list when they reply asking to stop (marks them Unsubscribed on the Contact Info tab, labels the
    email, replies to confirm, and emails you). The Mailing List tab shows who is still subscribed. The
    live copy has the spreadsheet ID filled in; this copy leaves it blank.
- `source-assets/` — full-size originals downloaded from the old site. Kept locally only (git-ignored, ~370 MB).

The header and footer are repeated in each page, so a menu or footer change needs to be made in all of them.

## Preview locally

```bash
python3 -m http.server 8420
```

Then open http://localhost:8420.

## Before going live

- [x] Choose a host: Cloudflare (see Hosting below).
- [x] Launched 2026-12-08: `www.hampytea.com` and `hampytea.com` are custom domains of the `hampy-website` Worker.
- [x] Terms of Use and Privacy Policy published at `/t/tou-and-privacy` (effective 2026-12-09; names Google, Cloudflare, Google Fonts, GoatCounter, Metricool and Venmo). Update it if the site starts collecting anything new.
- [x] Switch the links in the Apps Script emails (Order Form with its QR image, Order Total, Buyer Intake) from the GitHub preview to www.hampytea.com.
- [ ] Cancel the old Thryv website plan.

## Hosting

The site is hosted free on **Cloudflare** as a Worker that serves static files
(Workers & Pages → the `hampy-website` application), connected to this GitHub repository: every push
to `main` builds and publishes it. Build settings in Cloudflare: build command
`bash scripts/build-site.sh`, deploy command `npx wrangler deploy`.

- `wrangler.jsonc` names the Worker and points it at `_site/`. It serves `/order` from
  `order/index.html` (and redirects `/order/` to `/order`), and unknown addresses get `404.html`.
- `worker/index.js` runs only for the songs in `/audio`: it answers iPhone Safari's requests for part
  of a file (status 206), which Cloudflare's file serving doesn't, so the songs play on iPhones.
- `scripts/build-site.sh` copies the public files into `_site/` (not the Apps Script, the Worker
  code, tooling or notes).
- `_headers` sets the response headers Cloudflare sends.

**Domain.** hampytea.com is registered with Cloudflare Registrar (moved from Hostinger on
December 8, 2026; auto-renews each year, paid through March 23, 2028), with nameservers
`bob.ns.cloudflare.com` and `miki.ns.cloudflare.com`; registration and DNS are in Dean's
Cloudflare account. `www.hampytea.com` and `hampytea.com` are custom domains of the Worker; a
redirect rule sends `hampytea.com/*` to `https://www.hampytea.com/` (query string kept), and
Always Use HTTPS is on. The Google Workspace email records (MX, SPF, DKIM, DMARC, site
verification) live in the same DNS zone: leave them alone.

## Preview

Every push to `main` publishes a preview to GitHub Pages at
https://deanhampton.github.io/hampy-website/ (see `.github/workflows/preview.yml`).
The workflow rewrites root links (`/images/…`) to the `/hampy-website/` sub-path and marks
the preview `noindex`; the files in the repo stay unchanged and ready for hampytea.com.
