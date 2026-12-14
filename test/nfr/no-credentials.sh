#!/usr/bin/env bash
# REQ-059 with the simulated agent (issue #147, K2; TechSpec 5): after the E2E run, scans every Ramifold area
# (`.ramifold/`) below <folder> with gitleaks and for the check value that the test process had in ANTHROPIC_API_KEY.
# Expects 0 gitleaks findings and 0 hits; `local/errors.log` and `local/consent.json` must be among the scanned files.
# The check value is an invented value of the run, never a real credential. Needs gitleaks on PATH.
# Usage: ANTHROPIC_API_KEY=<check value> test/nfr/no-credentials.sh <folder with the kept test projects>
set -euo pipefail

fail() { echo "no-credentials: $*" >&2; exit 1; }

root="${1:?usage: no-credentials.sh <folder with the kept test projects>}"
check_value="${ANTHROPIC_API_KEY:?ANTHROPIC_API_KEY must hold the check value of the run}"
scan="$(mktemp -d)"
trap 'rm -rf "$scan"' EXIT

# Self-check: gitleaks finds the check value in a git-ignored local/errors.log of an area.
mkdir -p "$scan/control/local"
printf 'local/\n' > "$scan/control/.gitignore"
printf '%s\n' "$check_value" > "$scan/control/local/errors.log"
rc=0
gitleaks dir --no-banner --redact --exit-code 2 "$scan/control" > /dev/null 2>&1 || rc=$?
[ "$rc" -eq 2 ] || fail "gitleaks does not find the check value in local/errors.log (self-check failed, exit code $rc)"
rm -rf "$scan/control"

# Copies of all areas, so that gitleaks and the text search see only Ramifold areas.
count=0
while IFS= read -r -d '' area; do
  count=$((count + 1))
  cp -R "$area" "$scan/area-$count"
done < <(find "$root" -type d -name .ramifold -prune -print0)
[ "$count" -gt 0 ] || fail "no Ramifold area below $root"
for file in errors.log consent.json; do
  [ -n "$(find "$scan" -path "*/local/$file" -type f -print -quit)" ] || fail "no local/$file among the scanned areas"
done

gitleaks dir --no-banner --redact --exit-code 2 "$scan" || fail "gitleaks findings in the Ramifold areas (see above)"

rc=0
grep -rlF -e "$check_value" -- "$scan" || rc=$?
[ "$rc" -eq 1 ] || fail "the check value from ANTHROPIC_API_KEY is in the files above (grep exit code $rc)"

echo "no-credentials: $count Ramifold areas scanned, 0 gitleaks findings, 0 hits of the check value"
