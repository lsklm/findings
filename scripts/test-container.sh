#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if ! command -v podman >/dev/null 2>&1; then
  echo 'Podman is required. Install it and start its machine if needed.' >&2
  exit 1
fi
podman build --format docker -t localhost/investigation-findings:test .
container_id=$(podman run --rm -d localhost/investigation-findings:test)
cleanup() {
  podman stop "$container_id" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
if ! podman exec -i "$container_id" node --input-type=module < scripts/container-smoke.mjs; then
  podman logs "$container_id"
  exit 1
fi
podman healthcheck run "$container_id"
