#!/usr/bin/env bash
# Rebuild Specmark and refresh the tailnet-hosted static site.
# Telemetry/share-backend already stripped; this just rebuilds dist/ from src/.
set -euo pipefail
cd "$(dirname "$0")"

export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"

echo "==> installing deps (override global ignore-scripts so esbuild native binary installs)"
npm install --ignore-scripts=false --no-audit --no-fund

echo "==> building static bundle"
npm run build

echo "==> verifying no telemetry / external phone-home leaked into dist/"
if grep -roiE "specmark\.dev|googleapis|gstatic|umami|/api/share|fonts\.google" dist 2>/dev/null; then
  echo "!!! external reference found in dist/ — investigate before serving" >&2
  exit 1
fi
echo "    clean."

# Caddy serves dist/ directly off disk, so a rebuild is live immediately.
# (Restart only needed if you change the Caddyfile.)
echo "==> done. Live at http://100.112.14.9  (http://specmark.local)"
