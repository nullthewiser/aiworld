#!/usr/bin/env bash
# Helm chart end to end in a local k3d cluster. Needs docker, k3d, kubectl and helm.
set -euo pipefail
cluster=aiworld-e2e
command -v k3d >/dev/null || curl -sfL https://raw.githubusercontent.com/k3d-io/k3d/v5.9.0/install.sh | TAG=v5.9.0 bash
trap 'kill ${forward:-0} 2>/dev/null || true; k3d cluster delete $cluster' EXIT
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
