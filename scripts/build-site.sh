#!/usr/bin/env bash
# Copies the public website into _site/: every page, image and script, and none of the
# repo's own tooling or notes. Cloudflare Pages runs this on every push to main
# (build command "bash scripts/build-site.sh", output directory "_site"), and the
# GitHub preview uses it too.
set -euo pipefail
cd "$(dirname "$0")/.."

SKIP=" _site google-apps-script source-assets scripts worker README.md wrangler.jsonc "

rm -rf _site
mkdir _site
for f in *; do  # dotfiles (.git, .github, .claude) are never matched by *
  case "$SKIP" in *" $f "*) continue ;; esac
  cp -R "$f" _site/
done
find _site -name '.DS_Store' -delete
echo "Built _site: $(find _site -name '*.html' | wc -l | tr -d ' ') pages"
