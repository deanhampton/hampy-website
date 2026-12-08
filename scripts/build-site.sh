#!/usr/bin/env bash
# Copies the public website into _site/: every page, image and script, and none of the
# repo's own tooling or notes. Used by the GitHub preview and by the deploy to the server.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir _site
rsync -a \
  --exclude='/.*' \
  --exclude='/_site' \
  --exclude='/google-apps-script' \
  --exclude='/source-assets' \
  --exclude='/server' \
  --exclude='/scripts' \
  --exclude='/README.md' \
  --exclude='.DS_Store' \
  ./ _site/
echo "Built _site: $(find _site -name '*.html' | wc -l | tr -d ' ') pages"
