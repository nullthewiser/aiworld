# Security

The platform follows a zero-trust model: a network position grants nothing. Every internal
connection is encrypted and both ends prove who they are.

## Who may talk to whom
```mermaid
flowchart LR
  B[Browser / app] -- "HTTPS (REST)" --> E[Traefik edge]
  E -- mTLS --> G[Gateway / BFF]
  G -- "mTLS (REST, OpenID Connect)" --> I[Identity]
  G -- "mTLS (gRPC)" --> P[Nakama sidecar]
  P -- loopback --> N[Nakama]
  N -- "loopback to sidecar, then mTLS" --> I
  N -- "TLS + client certificate" --> D[(PostgreSQL)]
  I -- "TLS + client certificate" --> D
```

## Certificates (automatic)
```mermaid
flowchart TB
  subgraph Internal
    CA[Internal CA<br/>smallstep in Compose, cert-manager in Kubernetes] --> L[One certificate per service<br/>90 days, renewed 30 days early]
  end
  subgraph Public
    LE[Let's Encrypt] -- ACME HTTP-01 --> T[Traefik edge]
  end
```
Both the CA and Let's Encrypt are free. Services re-read renewed server certificates. Nakama reads its
database certificate at start, so restart it at least once every 60 days (any deployment does).

## In place
| Area | Measure |
| --- | --- |
| Browser | HttpOnly session cookie holding only a key; the tokens stay in the gateway (signing out ends the session; so does restarting the gateway), CSRF header, security headers, HSTS in production, rate limit |
| Sign-in | OpenID Connect with PKCE; signed and encrypted tokens; Nakama accepts custom sign-in only after the identity server confirms the token |
| Service to service | mutual TLS on every hop; each .NET service lists which certificate names may call it |
| Game server | listens on loopback only; only its sidecar can reach it; gRPC from the gateway |
| Database | TLS 1.3, client certificate named after the role, password, one database and role per service |
| Containers | non-root, read-only file systems, no Linux capabilities, no privilege escalation (PostgreSQL and Grafana are stock images) |
| Network | Compose: separate networks, only Traefik and Grafana publish ports. Kubernetes: default-deny ingress and egress policies |
| Transport | the public edge prefers the hybrid post-quantum key exchange X25519MLKEM768 |
| Secrets | random per installation; Helm accepts an existing Secret (External Secrets, OpenBao) |

Check it: `npm run stack` then `npm run test:zero-trust` (connections without the right identity must fail).

## Going public
`DOMAIN=play.example.org ACME_EMAIL=you@example.org npm run stack -- --public` turns on production
settings, Let's Encrypt and persistent token-signing certificates. Point the domain at the server and
open ports 80 and 443 first. Keep Terraform state remote (`infra/*/backend.tf.example`).

## Limits that remain
- Token signatures and internal certificates use classical algorithms; the libraries used do not yet offer
  post-quantum signatures. Post-quantum key exchange covers the public edge, not every internal hop.
- The database accepts any role that holds its own certificate and password; Nakama's sidecar accepts any
  certificate from the internal CA, and Nakama then requires its server key or a session.
- PostgreSQL, Grafana and the telemetry bundle are stock images that are less locked down than our own.
- The OTLP collector is plain inside its own private network, behind the mutual-TLS proxy.
- No external security review or penetration test has been done.

## AI
How AI runs, what it can reach and what still has to be built: [AI security and design](ai-security.md).
