#!/usr/bin/env bash
set -euo pipefail

id="${1:-}"
file="${2:-docs/SPEC.md}"

if [ -z "$id" ] || [ ! -f "$file" ]; then
  exit 0
fi

awk -v id="$id" '
BEGIN {
  target = "### " id " "
  in_fence = 0
  found = 0
}
{
  is_fence = ($0 ~ /^```/)
  if (!in_fence) {
    if (found) {
      if ($0 ~ /^## / || $0 ~ /^### [ST][0-9]/) {
        exit 0
      }
    } else if (index($0, target) == 1) {
      found = 1
    }
  }
  if (found) {
    print $0
  }
  if (is_fence) {
    in_fence = !in_fence
  }
}
' "$file"
