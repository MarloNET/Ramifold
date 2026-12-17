#!/usr/bin/env bash
# Operation without internet (REQ-056, REQ-064; TechSpec 5 row REQ-056; task #145): runs the unit, integration and
# end-to-end tests in a Linux network namespace without any connection. Only the loopback interface exists there, so
# Ramifold, the simulated agent (fake-claude) and Chromium reach 127.0.0.1 and nothing else.
# TechSpec v0.31 (task #374): the end-to-end run includes "Use in result" and "Discard draft" (F-ADO-01,
# use-in-result.spec.ts, discard-draft.spec.ts), the progress counter (F-CNT-01, progress-count.spec.ts) and the layout
# settings in the browser storage (F-LAY-02, layout-settings.spec.ts), so these work without network as well.
# Needs: Linux with unprivileged user namespaces (Ubuntu 24.04: sysctl kernel.apparmor_restrict_unprivileged_userns=0),
# `npm ci`, `npm run build` and the Playwright Chromium installed before (these steps need the network).
set -euo pipefail
cd "$(dirname "$0")/../.."

case "${RAMIFOLD_OFFLINE_STAGE:-}" in
  "")
    # 1. New user and network namespace; as root of the namespace bring up the loopback interface.
    exec unshare --user --map-root-user --net \
      env RAMIFOLD_OFFLINE_STAGE=loopback RAMIFOLD_OFFLINE_UID="$(id -u)" RAMIFOLD_OFFLINE_GID="$(id -g)" "$0"
    ;;
  loopback)
    ip link set lo up
    # 2. Back to the own user ID in the same network namespace: Chromium refuses its sandbox when run as root.
    exec unshare --user --map-user="$RAMIFOLD_OFFLINE_UID" --map-group="$RAMIFOLD_OFFLINE_GID" \
      env RAMIFOLD_OFFLINE_STAGE=run "$0"
    ;;
esac

echo "offline.sh: network interfaces: $(ip -brief link | tr '\n' ' ')"
# The namespace must not reach anything outside: neither by name (DNS) nor by address.
node -e '
  const targets = ["https://registry.npmjs.org/", "http://1.1.1.1/"];
  Promise.allSettled(targets.map((t) => fetch(t, { signal: AbortSignal.timeout(5000) }))).then((results) => {
    const reached = targets.filter((t, i) => results[i].status === "fulfilled");
    if (reached.length > 0) { console.error("offline.sh: network reachable: " + reached.join(", ")); process.exit(1); }
    console.log("offline.sh: no connection to " + targets.join(", "));
  });
'

node_modules/.bin/vitest run --project unit --project integration
node_modules/.bin/playwright test
echo "offline.sh: all tests passed without network"
