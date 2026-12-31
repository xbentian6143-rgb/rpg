#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci --no-audit --no-fund
npm run sync
# Use the same approved opaque 1024px PNG as the Web brand assets, without upscaling.
icon="../renewal/brand-refresh-20261231/brand-pwa-1024.png"
dest="ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
cp "$icon" "$dest"
cmp "$icon" "$dest"
