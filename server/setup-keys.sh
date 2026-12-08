#!/usr/bin/env bash
# Run once on Dean's Mac, in Terminal, before the server is created:
#   server/setup-keys.sh
# 1. Makes an SSH key for signing in to the server (~/.ssh/hampy_server), if there isn't one.
# 2. Makes the key GitHub Actions uses to send the site, stores its private half as the
#    repository secret HAMPY_DEPLOY_KEY, and keeps only the public half (server/deploy_key.pub).
# 3. Connects the Hetzner command-line tool: paste the API token from Hetzner when it asks.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=deanhampton/hampy-website

echo "== 1. Your key for the server"
if [ -f ~/.ssh/hampy_server ]; then
  echo "Already there: ~/.ssh/hampy_server"
else
  mkdir -p ~/.ssh && chmod 700 ~/.ssh
  ssh-keygen -q -t ed25519 -N "" -C "hampy-server admin" -f ~/.ssh/hampy_server
  echo "Made ~/.ssh/hampy_server"
fi

echo "== 2. The deploy key for GitHub Actions"
if [ -f server/deploy_key.pub ]; then
  echo "Already there: server/deploy_key.pub (delete it and run again to make a new one)"
else
  tmp=$(mktemp -d)
  ssh-keygen -q -t ed25519 -N "" -C "hampy-website deploy (GitHub Actions)" -f "$tmp/key"
  gh secret set HAMPY_DEPLOY_KEY --repo "$REPO" < "$tmp/key"
  cp "$tmp/key.pub" server/deploy_key.pub
  rm -rf "$tmp"
  echo "Stored the secret HAMPY_DEPLOY_KEY in GitHub; public half in server/deploy_key.pub"
fi

echo "== 3. Hetzner"
if hcloud context list -o noheader -o columns=name 2>/dev/null | grep -qx hampy; then
  echo "Already connected (hcloud context: hampy)"
else
  echo "Paste the API token from Hetzner (Security > API tokens, Read & Write) when asked."
  hcloud context create hampy
fi
echo "Done. Tell Claude the keys are ready."
