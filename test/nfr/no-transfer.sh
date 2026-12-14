#!/usr/bin/env bash
# REQ-061 with the simulated agent (issue #147, K1; TechSpec 5): runs the complete E2E suite (test/e2e: all flows of
# requirements 5.2, RAMIFOLD_AGENT=fake) in its own network namespace and captures every packet there with tcpdump.
# The namespace has only loopback and a dummy interface that carries the default routes: nothing leaves the machine,
# and every attempt to reach a target outside it is in the capture. Expects 0 TCP or UDP packets other than
# loopback <-> loopback (127.0.0.0/8, ::1: lock check at 127.0.0.1, browser, test runner, the foreign test page of
# REQ-058 at 127.0.0.2); DNS counts as a finding, also on loopback (git in test steps needs a configured identity,
# otherwise it looks up the host name).
# Linux only; needs passwordless sudo, ip, tcpdump, setpriv, `npm run build` and the Playwright Chromium. The
# environment goes to `playwright test` unchanged (ci.yml passes ANTHROPIC_API_KEY, TMPDIR and
# RAMIFOLD_TEST_KEEP_PROJECTS for test/nfr/no-credentials.sh); arguments go to `playwright test`.
# Usage: test/nfr/no-transfer.sh [playwright arguments]
set -euo pipefail

fail() { echo "no-transfer: $*" >&2; exit 1; }

cd "$(dirname "$0")/../.."
ns="ramifold-nfr-$$"
work="$(mktemp -d)"
capture_pid=""
finding_filter="(tcp or udp) and not (((src net 127.0.0.0/8 and dst net 127.0.0.0/8) or (src host ::1 and dst host ::1)) and not port 53)"

in_ns() { sudo ip netns exec "$ns" "$@"; }

start_capture() {
  sudo ip netns exec "$ns" sh -c 'echo $$ > "$1.pid"; exec tcpdump -i any -n -U -Z root -w "$1"' sh "$1" 2> "$1.log" &
  capture_pid=$!
  for _ in $(seq 1 100); do
    grep -q "listening on" "$1.log" && return 0
    sleep 0.1
  done
  cat "$1.log" >&2
  fail "tcpdump did not start"
}

stop_capture() {
  sudo kill -INT "$(cat "$1.pid")"
  wait "$capture_pid" || true
  capture_pid=""
}

count_packets() { tcpdump -n -r "$1" "$2" 2> /dev/null | wc -l; }

cleanup() {
  [ -z "$capture_pid" ] || sudo kill -INT "$(cat "$work"/*.pcap.pid)" 2> /dev/null || true
  sudo ip netns delete "$ns" 2> /dev/null || true
}
trap cleanup EXIT

sudo ip netns add "$ns"
in_ns ip link set lo up
in_ns ip link add nfr0 type dummy
in_ns ip addr add 10.147.0.1/24 dev nfr0
in_ns ip -6 addr add fd00:147::1/64 dev nfr0 nodad
in_ns ip link set nfr0 up
in_ns ip route add default dev nfr0
in_ns ip -6 route add default dev nfr0

# Self-check: an outgoing connection attempt from the namespace is in the capture.
start_capture "$work/control.pcap"
in_ns timeout 2 bash -c 'exec 3<> /dev/tcp/192.0.2.1/9' 2> /dev/null || true
stop_capture "$work/control.pcap"
[ "$(count_packets "$work/control.pcap" "tcp and dst host 192.0.2.1")" -gt 0 ] ||
  fail "the capture does not show an outgoing connection attempt (self-check failed)"

start_capture "$work/run.pcap"
rc=0
# As the calling user with the calling environment (sudo resets PATH even with --preserve-env, and the loader drops
# TMPDIR for the setuid sudo; both are passed again). Without
# GITHUB_EVENT_PATH: in a GitHub pull request the Playwright runner itself would `git fetch` the base commit from
# github.com for its report (not Ramifold, but a DNS finding in the capture).
sudo --preserve-env ip netns exec "$ns" setpriv --reuid="$(id -u)" --regid="$(id -g)" --init-groups \
  env -u GITHUB_EVENT_PATH "PATH=$PATH" "HOME=$HOME" "TMPDIR=${TMPDIR:-/tmp}" node_modules/.bin/playwright test "$@" || rc=$?
stop_capture "$work/run.pcap"

[ "$rc" -eq 0 ] || fail "the E2E run failed (exit code $rc)"
local_packets="$(count_packets "$work/run.pcap" "tcp and src host 127.0.0.1 and dst host 127.0.0.1")"
[ "$local_packets" -gt 0 ] || fail "the capture shows no traffic of the E2E run"
findings="$(tcpdump -n -r "$work/run.pcap" "$finding_filter" 2> /dev/null)"
[ -z "$findings" ] || { echo "$findings" >&2; fail "packets to targets outside the machine or DNS (see above)"; }

echo "no-transfer: E2E run passed; $local_packets packets 127.0.0.1 <-> 127.0.0.1, 0 packets outside loopback to other targets, 0 DNS"
