# The app behind Google's load balancer. The machine has no public address:
# players arrive through the balancer, administrators through Identity-Aware Proxy, and it reaches out through NAT.
terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 7.0" }
  }
}
provider "google" {
  project = var.project
  region  = var.region
}

resource "google_compute_network" "app" {
  name                    = var.name
  auto_create_subnetworks = false
}
resource "google_compute_subnetwork" "app" {
  name                     = var.name
  network                  = google_compute_network.app.id
  ip_cidr_range            = "10.30.0.0/24"
  private_ip_google_access = true
  log_config {
    aggregation_interval = "INTERVAL_10_MIN"
    flow_sampling        = 0.1
  }
}
resource "google_compute_router" "app" {
  name    = var.name
  network = google_compute_network.app.id
}
resource "google_compute_router_nat" "app" {
  name                               = var.name
  router                             = google_compute_router.app.name
  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "ALL_SUBNETWORKS_ALL_IP_RANGES"
}

resource "google_compute_firewall" "balancer" {
  name    = "${var.name}-balancer"
  network = google_compute_network.app.name
  # Google's load balancers and health checks.
  source_ranges = ["130.211.0.0/22", "35.191.0.0/16"]
  target_tags   = [var.name]
  allow {
    protocol = "tcp"
    ports    = ["80"]
  }
}
resource "google_compute_firewall" "admin" {
  name    = "${var.name}-ssh"
  network = google_compute_network.app.name
  # Identity-Aware Proxy: "gcloud compute ssh --tunnel-through-iap".
  source_ranges = ["35.235.240.0/20"]
  target_tags   = [var.name]
  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
}

resource "google_compute_instance" "app" {
  name                    = var.name
  zone                    = "${var.region}-a"
  machine_type            = "e2-small"
  tags                    = [var.name]
  metadata                = { block-project-ssh-keys = "true" }
  metadata_startup_script = local.init
  boot_disk {
    initialize_params { image = "ubuntu-os-cloud/ubuntu-2404-lts-amd64" }
  }
  network_interface {
    subnetwork = google_compute_subnetwork.app.id
  }
  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }
  depends_on = [google_compute_router_nat.app]
}
