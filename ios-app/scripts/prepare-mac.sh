#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci --no-audit --no-fund
npm run sync
# Reuse the existing Giftale icon, flattened to an opaque 1024px App Store icon.
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
sips -s format jpeg ../auto-learning/media/pwa-512.png --out "$tmp/icon.jpg" >/dev/null
sips -z 1024 1024 -s format png "$tmp/icon.jpg" --out ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png >/dev/null
