#!/usr/bin/env bash
# Acceptance start from a clone (TechSpec 4.3, 6; Baseline section 11): ./start.sh [folder]
# Checks Node.js and Git, installs dependencies and builds when needed, then starts Ramifold.
# Without a folder: the demo folder ./.demo/rag-projekt, created once (Git repository, seed default, first commit).
# Port via PORT; without Claude Code: RAMIFOLD_AGENT=fake ./start.sh.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "start.sh: Node.js 24 or newer is required, but node was not found." >&2
  exit 1
fi
if [ "$(node -p 'Number(process.versions.node.split(".")[0])')" -lt 24 ]; then
  echo "start.sh: Node.js 24 or newer is required, found $(node --version)." >&2
  exit 1
fi
if ! command -v git >/dev/null 2>&1; then
  echo "start.sh: Git is required, but git was not found." >&2
  exit 1
fi

if [ ! -f "$ROOT/node_modules/.package-lock.json" ] || [ "$ROOT/package-lock.json" -nt "$ROOT/node_modules/.package-lock.json" ]; then
  (cd "$ROOT" && npm ci)
fi

SERVER="$ROOT/dist/server/ramifold-server.mjs"
if [ ! -f "$SERVER" ] || [ ! -f "$ROOT/dist/web/index.html" ] ||
  [ -n "$(find "$ROOT/src" "$ROOT/package-lock.json" "$ROOT/vite.config.ts" "$ROOT/vite.server.config.ts" -newer "$SERVER" -print -quit)" ]; then
  (cd "$ROOT" && npm run build)
fi

if [ "$#" -eq 0 ]; then
  DEMO="$ROOT/.demo/rag-projekt"
  if [ ! -d "$DEMO" ]; then
    # Built in a temporary folder and moved at the end, so an aborted first call leaves no half demo folder.
    NEW="$ROOT/.demo/.rag-projekt-new"
    rm -rf "$NEW"
    (cd "$ROOT" && node --import tsx tools/seed/seed.ts "$NEW" --scenario default)
    git -C "$NEW" init --quiet --initial-branch=main
    git -C "$NEW" add -A
    git -C "$NEW" -c user.name="Ramifold Demo" -c user.email="demo@ramifold.invalid" -c commit.gpgsign=false \
      commit --quiet -m "Demo plan Eigenes produktives RAG"
    mv "$NEW" "$DEMO"
  fi
  set -- "$DEMO"
fi

# Runs in the caller's folder, so a relative folder means the same as on the command line.
exec node "$ROOT/bin/ramifold.cjs" "$@"
