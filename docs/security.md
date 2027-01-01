# Security

## In place
| Area | Measure |
| --- | --- |
| Browser | HttpOnly session cookie only (no tokens in scripts), CSRF header, security headers, rate limit |
| Sign-in | OpenID Connect with PKCE; signed and encrypted tokens; Nakama accepts custom sign-in only after the identity server confirms the token |
| Containers | our services are distroless and non-root; read-only file systems, no Linux capabilities, no privilege escalation (PostgreSQL and Grafana are the stock images) |
| Network | only Traefik and Grafana publish ports, on this machine only; the database network has no outside route |
| Secrets | random per machine in `infra/stack/.env`; no default Nakama keys |
| Transport | HTTPS on port 8443 (TLS 1.2+), offering the hybrid post-quantum key exchange X25519MLKEM768 |
| Session signing | Nakama session tokens are HMAC-signed JWTs with random 256-bit keys |

## Rootless Docker
Nothing in the stack needs root on the host. On Linux use Docker's rootless mode; on Windows, Docker Desktop runs containers inside its own virtual machine.

## Not in place
- Traffic between containers is not encrypted or mutually authenticated, so this is not full zero trust.
- Token signatures are classical. The libraries used do not yet offer post-quantum signatures.
- The world bridge uses secret bearer tokens, not HMAC-signed requests.
- No secrets manager, certificate rotation, image signing or external security review.

## Going public
Use a real certificate (Traefik's ACME resolver with your domain), run the services with `ASPNETCORE_ENVIRONMENT=Production` and persistent signing certificates, turn the test sign-in off, and keep Terraform state remote (`infra/*/backend.tf.example`).
