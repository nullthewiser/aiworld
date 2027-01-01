#!/usr/bin/env bash
# The whole quality gate, identical on your machine, GitHub and Gitea. Needs Node, Docker and (for .NET) the SDK image.
#   scripts/quality.sh            run everything, report every failure
#   scripts/quality.sh secrets    run one check
set -uo pipefail
cd "$(dirname "$0")/.."

# Set DOCKER_RUN_ARGS to add proxy or CA options on restricted networks.
run() { docker run --rm -v "$PWD:/src" -w /src ${DOCKER_RUN_ARGS:-} "$@"; }

check_suppressions() { node scripts/no-suppressions.mjs; }
check_types() { npx vue-tsc -p tsconfig.json && npx tsc -p apps/backend/tsconfig.json --noEmit; }
check_lint() { npx eslint . --max-warnings 0; }
check_duplication() { npx jscpd apps packages services scripts --min-tokens 60 --threshold 1 --ignore "**/node_modules/**,**/dist/**,**/bin/**,**/obj/**,**/android/**,**/ios/**,**/protos/**,**/*.json" --reporters console; }
check_audit() { npm audit --audit-level=low; }
check_dotnet() { for s in gateway identity; do run mcr.microsoft.com/dotnet/sdk:10.0 dotnet build "services/$s" -c Release || return 1; done; }
check_secrets() { run ghcr.io/gitleaks/gitleaks:v8.30.1 git /src --redact --no-banner; }
check_sast() { run semgrep/semgrep:latest semgrep scan --config p/default --config p/typescript --config p/csharp --config p/dockerfile --config p/secrets --error --metrics=off --exclude node_modules --exclude dist --exclude protos; }
check_trivy() { run aquasec/trivy:latest fs --scanners vuln,misconfig,secret --severity HIGH,CRITICAL --exit-code 1 --skip-dirs '**/node_modules' --skip-dirs '**/bin' --skip-dirs '**/obj' /src; }
check_osv() { run ghcr.io/google/osv-scanner:latest scan source --lockfile=/src/package-lock.json; }

all="suppressions types lint duplication audit dotnet secrets sast trivy osv"
failed=""
for name in ${*:-$all}; do
  echo "== $name"
  "check_$name" || failed="$failed $name"
done
if [ -n "$failed" ]; then echo "FAILED:$failed"; exit 1; fi
echo "quality gate passed"
