#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
if ! command -v node >/dev/null || [ "$(node -p 'Number(process.versions.node.split(".")[0])')" -lt 22 ]; then
  brew install node@22
  export PATH="$(brew --prefix node@22)/bin:$PATH"
fi
bash scripts/prepare-mac.sh
