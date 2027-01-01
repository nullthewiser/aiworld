# Cloudflare in front of the platform and the website. Free plan features only.
# Needs a domain already added to your Cloudflare account, and CLOUDFLARE_API_TOKEN in the environment.
terraform {
  required_version = ">= 1.14"
  required_providers {
    cloudflare = { source = "cloudflare/cloudflare", version = "~> 5.30" }
  }
}
provider "cloudflare" {}

locals {
  app_host   = "${var.app_name}.${var.domain}"
  admin_host = "admin.${local.app_host}"
}

# Proxied, so visitors never connect to the server's address directly.
resource "cloudflare_dns_record" "server" {
  for_each = toset([local.app_host, local.admin_host])
  zone_id  = var.zone_id
  name     = each.key
  type     = "A"
  content  = var.server_ip
  proxied  = true
  ttl      = 1
}

# The website stays on GitHub Pages, behind the same protection.
resource "cloudflare_dns_record" "website" {
  count   = var.website_host == "" ? 0 : 1
  zone_id = var.zone_id
  name    = var.website_host
  type    = "CNAME"
  content = var.website_target
  proxied = true
  ttl     = 1
}

resource "cloudflare_zone_setting" "security" {
  for_each   = { ssl = "strict", always_use_https = "on", min_tls_version = "1.2" }
  zone_id    = var.zone_id
  setting_id = each.key
  value      = each.value
}

# The free plan allows one rate limit: spend it on sign-in.
resource "cloudflare_ruleset" "sign_in_limit" {
  zone_id = var.zone_id
  name    = "sign-in rate limit"
  kind    = "zone"
  phase   = "http_ratelimit"
  rules = [{
    description = "slow down repeated sign-in attempts"
    expression  = "(starts_with(http.request.uri.path, \"/auth/\")) or (http.request.uri.path eq \"/bff/login\")"
    action      = "block"
    ratelimit = {
      characteristics     = ["cf.colo.id", "ip.src"]
      period              = 10
      requests_per_period = var.sign_in_requests_per_10s
      mitigation_timeout  = 10
    }
  }]
}

# Only named staff reach the admin portal. The game's own roles still apply after that.
resource "cloudflare_zero_trust_access_policy" "staff" {
  account_id = var.account_id
  name       = "${var.app_name} staff"
  decision   = "allow"
  include = concat(
    [for address in var.staff_emails : { email = { email = address } }],
    [for domain in var.staff_email_domains : { email_domain = { domain = domain } }],
  )
}

resource "cloudflare_zero_trust_access_application" "admin" {
  account_id       = var.account_id
  name             = "${var.app_name} admin"
  type             = "self_hosted"
  domain           = local.admin_host
  session_duration = "8h"
  policies         = [{ id = cloudflare_zero_trust_access_policy.staff.id, precedence = 1 }]
}

data "cloudflare_ip_ranges" "edge" {}
