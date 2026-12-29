#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-3000}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
export PORT

cd "$PROJECT_DIR"
/usr/bin/time -p test -f index.html
/usr/bin/time -p test -f style.css
/usr/bin/time -p test -f game.js

# This project is dependency-free static HTML/CSS/JavaScript; dist is its build.
/usr/bin/time -p mkdir -p "$PROJECT_DIR/dist"
/usr/bin/time -p cp "$PROJECT_DIR/index.html" "$PROJECT_DIR/style.css" "$PROJECT_DIR/game.js" "$PROJECT_DIR/dist/"
/usr/bin/time -p mkdir -p "$OPENCODE_WEB_DIR"
/usr/bin/time -p node -e 'const fs=require("node:fs"); const p=process.argv[1]; const dir=process.argv[2]; fs.writeFileSync(p, JSON.stringify({project:process.argv[3],directory:dir}, null, 2)+"\n")' \
  "$OPENCODE_WEB_DIR/deployment-output.json" "$PROJECT_DIR/dist" "$PROJECT_DIR"
/usr/bin/time -p test -s "$PROJECT_DIR/dist/index.html"

cd "$PROJECT_DIR/dist"
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0
