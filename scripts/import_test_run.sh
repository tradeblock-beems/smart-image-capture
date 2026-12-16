#!/usr/bin/env bash
# Unpack a test-run zip (exported from the review screen, usually AirDropped
# into ~/Downloads) into test-captures/<run-id>/ for review. Gitignored.
# Usage: scripts/import_test_run.sh [path/to/smart-capture-run-*.zip]   (default: newest in ~/Downloads)
set -euo pipefail

zip="${1:-$(ls -t "$HOME"/Downloads/smart-capture-run-*.zip 2>/dev/null | head -1 || true)}"
if [[ -z "$zip" || ! -f "$zip" ]]; then
  echo "No smart-capture-run-*.zip found in ~/Downloads" >&2
  exit 1
fi

run_id="$(basename "$zip" .zip)"
run_id="${run_id#smart-capture-run-}"
dest="$(cd "$(dirname "$0")/.." && pwd)/test-captures/$run_id"

mkdir -p "$dest"
unzip -oq "$zip" -d "$dest"
echo "$dest"
ls "$dest"
