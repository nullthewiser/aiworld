output "admin_host" { value = local.admin_host }
output "access_audience" {
  value       = cloudflare_zero_trust_access_application.admin.aud
  description = "CLOUDFLARE_ACCESS_AUDIENCE for the gateway"
}
output "cloudflare_ips" {
  value       = join(",", concat(data.cloudflare_ip_ranges.edge.ipv4_cidrs, data.cloudflare_ip_ranges.edge.ipv6_cidrs))
  description = "CLOUDFLARE_IPS for compose.cloudflare.yaml, and for the server's firewall"
}
