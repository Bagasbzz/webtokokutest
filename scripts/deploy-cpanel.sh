#!/usr/bin/env bash
# Deploy webtokoku on cPanel (Setup Node.js App / Passenger).
# Run from the app folder over SSH, or call it from the CI/CD job:
#   bash scripts/deploy-cpanel.sh
#
# Needs: the Node.js app already created in cPanel with startup file server.js,
# and .env.production present in this folder (see docs/DEPLOY_CPANEL.md).
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env.production ]; then
  echo "ERROR: .env.production belum ada. NEXT_PUBLIC_* harus tersedia saat build." >&2
  exit 1
fi

# Activate the Node virtualenv cPanel created, if the caller has not already.
# cPanel shows the exact path at the top of the Node.js App page, e.g.
#   source /home/USER/nodevenv/webtokoku/20/bin/activate
if [ -n "${CPANEL_NODEVENV:-}" ] && [ -f "$CPANEL_NODEVENV/bin/activate" ]; then
  # shellcheck disable=SC1091
  source "$CPANEL_NODEVENV/bin/activate"
fi

echo "== Node $(node -v), npm $(npm -v)"

if [ -d .git ]; then
  git pull --ff-only
fi

# devDependencies (typescript, tailwind) are needed for the build. Use
# `npm install`, not `npm ci`: on CloudLinux node_modules is a symlink into the
# nodevenv and `npm ci` would delete it.
npm install --include=dev --no-audit --no-fund

# Keep the build inside the account's memory limit.
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=3072}"
npm run build

# Passenger restarts the app when this file is touched.
mkdir -p tmp
touch tmp/restart.txt

echo "== Deploy selesai, aplikasi di-restart."
