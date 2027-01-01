# What players reach. With a domain it is HTTPS with a certificate Google renews; without one, HTTP for a trial.
resource "google_compute_instance_group" "app" {
  name      = var.name
  zone      = google_compute_instance.app.zone
  instances = [google_compute_instance.app.self_link]
  named_port {
    name = "web"
    port = 80
  }
}
resource "google_compute_health_check" "app" {
  name = var.name
  http_health_check {
    port         = 80
    request_path = "/api/state"
  }
}
resource "google_compute_backend_service" "app" {
  name                  = var.name
  load_balancing_scheme = "EXTERNAL_MANAGED"
  protocol              = "HTTP"
  port_name             = "web"
  health_checks         = [google_compute_health_check.app.id]
  backend {
    group = google_compute_instance_group.app.id
  }
}
resource "google_compute_url_map" "app" {
  name            = var.name
  default_service = google_compute_backend_service.app.id
}
resource "google_compute_global_address" "app" { name = var.name }

resource "google_compute_managed_ssl_certificate" "app" {
  count = var.domain == "" ? 0 : 1
  name  = var.name
  managed { domains = [var.domain] }
}
resource "google_compute_ssl_policy" "app" {
  name            = var.name
  profile         = "MODERN"
  min_tls_version = "TLS_1_2"
}
resource "google_compute_target_https_proxy" "app" {
  count            = var.domain == "" ? 0 : 1
  name             = var.name
  url_map          = google_compute_url_map.app.id
  ssl_certificates = [google_compute_managed_ssl_certificate.app[0].id]
  ssl_policy       = google_compute_ssl_policy.app.id
}
resource "google_compute_target_http_proxy" "app" {
  count   = var.domain == "" ? 1 : 0
  name    = var.name
  url_map = google_compute_url_map.app.id
}
resource "google_compute_global_forwarding_rule" "app" {
  name                  = var.name
  load_balancing_scheme = "EXTERNAL_MANAGED"
  ip_address            = google_compute_global_address.app.id
  port_range            = var.domain == "" ? "80" : "443"
  target                = var.domain == "" ? google_compute_target_http_proxy.app[0].id : google_compute_target_https_proxy.app[0].id
}
