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

- [ ] Choose a host (GitHub Pages, Netlify, Cloudflare Pages or Vercel all work with no build step).
- [ ] Get control of the `hampytea.com` DNS from Thryv and point it at the new host.
- [ ] Check the Thryv contract term / cancellation notice.
- [ ] Write Hampy’s own Terms of Use and Privacy Policy. The old site embedded Thryv’s documents; the new page is a placeholder.
