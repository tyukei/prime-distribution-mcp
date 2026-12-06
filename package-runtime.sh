#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"

npm run build
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
mkdir "$stage/dist"
cp dist/prime-distribution.html "$stage/dist/"
printf '%s\n' '{"type":"module","engines":{"node":"22"}}' > "$stage/package.json"
./node_modules/.bin/esbuild server.mjs --bundle --platform=node --target=node22 --format=esm \
  --banner:js='import {createRequire} from "node:module"; import {fileURLToPath} from "node:url"; import {dirname} from "node:path"; const require = createRequire(import.meta.url); const __filename = fileURLToPath(import.meta.url); const __dirname = dirname(__filename);' \
  --outfile="$stage/server.js"
(
  cd "$stage"
  zip -q -r runtime.zip server.js package.json dist
)
mv -- "$stage/runtime.zip" dist/prime-distribution-runtime.zip
printf '%s\n' 'dist/prime-distribution-runtime.zip'
