# Admin portal and Cloudflare

Optional. Without a domain and a Cloudflare account the local stack works as before.

## Admin portal on its own address

Set `ADMIN_HOST` and `ADMIN_URL`, and staff calls are refused everywhere else. The public server setup uses
`admin.<DOMAIN>`, which needs its own DNS record. To try it locally:

    ADMIN_HOST=admin.localhost ADMIN_URL=http://admin.localhost:8080 npm run stack
    npm run test:admin-portal

Then open <http://admin.localhost:8080> and sign in as `admin`. Roles still decide what each person may do.

## Cloudflare in front

`infra/cloudflare` sets up, with free-plan features:

- proxied DNS for the platform, the admin portal and optionally the website (which stays on GitHub Pages)
- strict TLS, always HTTPS, TLS 1.2 or newer
- one rate limit, on sign-in
- Cloudflare Access on the admin portal, so only the email addresses or domains you list get there

Check Cloudflare's current free-plan limits before relying on them, including the number of Access users.

1. Add your domain to Cloudflare and create an API token limited to that zone and account (DNS, zone
   settings, WAF rules, Access).
2. In `infra/cloudflare`: `terraform init`, then `terraform apply` with `account_id`, `zone_id`, `domain`,
   `server_ip` and `staff_emails` or `staff_email_domains`.
3. On the server set `CLOUDFLARE_ACCESS_TEAM` (your Zero Trust team name), `CLOUDFLARE_ACCESS_AUDIENCE` and
   `CLOUDFLARE_IPS` (both Terraform outputs). The gateway then checks Access's signed token itself, so reaching
   the server directly does not get past it.
4. Start with `compose.yaml`, `compose.prod.yaml` and `compose.cloudflare.yaml`.
5. Allow ports 80 and 443 only from the Cloudflare addresses in the server's firewall.

## Controls inside the portal

Set `CLOUDFLARE_API_TOKEN` (zone settings and cache purge only) and `CLOUDFLARE_ZONE_ID` on the server. Admins
then see the security level in **Staff**, can switch **Under attack mode** and clear the cache. Each change is
in the audit log.

## Not verified

The Terraform passes `terraform validate`, and the server parts are tested against stand-ins. Nothing has been
applied to a real Cloudflare account or domain. The Helm values `admin.*`
and `cloudflareZoneId` carry them on Kubernetes; not tried on a cluster.
