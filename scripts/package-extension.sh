#!/usr/bin/env bash
# Rebuilds public/downloads/newton-attendance.zip from ./extension
# manifest.json ends up at the ZIP root, so "Load unpacked" works on the extracted folder.
set -euo pipefail
cd "$(dirname "$0")/../extension"
OUT="../public/downloads/newton-attendance.zip"
rm -f "$OUT"
zip -r -X "$OUT" . -x "*.DS_Store" "__MACOSX/*" >/dev/null
echo "Wrote $OUT"; unzip -l "$OUT" | tail -n 1
