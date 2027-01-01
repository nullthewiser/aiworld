#!/bin/sh
# Internal certificate authority (smallstep). Issues one certificate per service and renews them.
# Each service only ever sees its own directory; the CA key stays in /ca.
set -eu
umask 077
[ -f /ca/ca.crt ] || step certificate create "aiworld internal CA" /ca/ca.crt /ca/ca.key \
  --profile root-ca --no-password --insecure --not-after 87600h

# issue <directory> <owner uid> <common name> [extra DNS names]
# A database client certificate's common name must be the role name.
issue() {
  dir=/certs/$1 uid=$2 cn=$3; shift 3
  if [ ! -f "$dir/tls.crt" ] || step certificate needs-renewal "$dir/tls.crt" --expires-in 720h >/dev/null 2>&1 \
     || ! step certificate verify "$dir/tls.crt" --roots /ca/ca.crt >/dev/null 2>&1; then
    sans="--san $cn"; for s in "$@"; do sans="$sans --san $s"; done
    # shellcheck disable=SC2086
    step certificate create "$cn" /tmp/tls.crt /tmp/tls.key --profile leaf --ca /ca/ca.crt --ca-key /ca/ca.key \
      --no-password --insecure --not-after 2160h --force $sans
    for f in ca.crt tls.key tls.crt; do
      src=/tmp/$f; [ "$f" = ca.crt ] && src=/ca/ca.crt
      cp "$src" "$dir/.$f" && mv -f "$dir/.$f" "$dir/$f"
    done
    rm /tmp/tls.key /tmp/tls.crt
    echo "issued $cn"
  fi
  chown -R "$uid:$uid" "$dir"
  chmod 500 "$dir"; chmod 400 "$dir/tls.key"; chmod 444 "$dir/tls.crt" "$dir/ca.crt"
}

# Token signing and encryption certificates for production sign-in (kept, not rotated automatically).
sign() {
  [ -f "/certs/identity/$1.p12" ] && return
  step certificate create "aiworld $1" /tmp/$1.crt /tmp/$1.key --profile self-signed --subtle \
    --kty RSA --size 3072 --no-password --insecure --not-after 17520h --force
  step certificate p12 /certs/identity/$1.p12 /tmp/$1.crt /tmp/$1.key --no-password --insecure
  chown 1654:1654 "/certs/identity/$1.p12"; chmod 400 "/certs/identity/$1.p12"
  rm /tmp/$1.crt /tmp/$1.key
}

all() {
  issue traefik 65532 traefik
  issue gateway 1654 gateway
  issue identity 1654 identity
  issue nakama-proxy 65532 nakama-proxy nakama
  issue postgres 70 postgres
  issue db-nakama 1000 nakama
  issue db-identity 1654 identity
  issue db-postgres 0 postgres
  issue db-grafana 0 grafana_ro
  issue herald 65532 herald
  issue telemetry-proxy 65532 otel
  sign signing
  sign encryption
}
all
touch /tmp/ready
while sleep 43200; do all; done
