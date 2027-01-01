#!/usr/bin/env bash
# Helm chart end to end in a local k3d cluster. Needs docker, k3d, kubectl and helm.
set -euo pipefail
cluster=aiworld-e2e
if ! command -v k3d >/dev/null; then
  arch=$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/')
  base=https://github.com/k3d-io/k3d/releases/download/v5.9.0
  tools=$(mktemp -d)
  curl -sfLo "$tools/k3d-linux-$arch" "$base/k3d-linux-$arch"
  curl -sfL "$base/checksums.txt" | grep "k3d-linux-$arch$" | sed 's| .*/| |;s|  *|  |' | (cd "$tools" && sha256sum -c -)
  install -m755 "$tools/k3d-linux-$arch" "$tools/k3d" && PATH="$tools:$PATH"
fi
cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "::error::$(kubectl -n aiworld get pods --no-headers 2>&1 | tr '\n' ';' | cut -c1-400) $(kubectl -n aiworld get events --sort-by=.lastTimestamp 2>/dev/null | grep Warning | tail -3 | tr '\n' ' ' | cut -c1-500)"
  fi
  if [ -n "${forward:-}" ]; then kill "$forward" 2>/dev/null || true; fi
  k3d cluster delete $cluster
  exit $status
}
trap cleanup EXIT
k3d cluster create $cluster --no-lb --k3s-arg '--disable=traefik@server:0' --wait
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.22.0/cert-manager.yaml
kubectl -n cert-manager rollout status deploy/cert-manager-webhook --timeout=5m
for name in gateway identity nakama; do
  docker build -q -f docker/$name.Dockerfile -t ghcr.io/nullthewiser/aiworld/$name:latest .
  k3d image import -c $cluster ghcr.io/nullthewiser/aiworld/$name:latest
done
kubectl create namespace aiworld
helm upgrade --install aw deploy/helm/aiworld -n aiworld --set devLogin=true --wait --timeout 8m \
  || { kubectl -n aiworld get pods; kubectl -n aiworld get events --sort-by=.lastTimestamp | tail -30; exit 1; }
kubectl -n aiworld port-forward svc/edge 8080:8080 >/dev/null &
forward=$!
for _ in $(seq 60); do curl -sf -o /dev/null http://localhost:8080/health && break; sleep 2; done
npm run test:stack
