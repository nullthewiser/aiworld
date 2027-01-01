terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 7.0" }
  }
}
variable "project" { type = string }
provider "google" {
  project = var.project
  region  = "northamerica-northeast1"
}
resource "google_compute_firewall" "app" {
  name          = "creature"
  network       = "default"
  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["creature"]
  allow {
    protocol = "tcp"
    ports    = ["80"]
  }
}
resource "google_compute_firewall" "admin" {
  name          = "creature-ssh"
  network       = "default"
  source_ranges = [var.admin_cidr]
  target_tags   = ["creature"]
  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
}
resource "google_compute_instance" "app" {
  name                    = "creature"
  zone                    = "northamerica-northeast1-a"
  machine_type            = "e2-small"
  tags                    = ["creature"]
  metadata_startup_script = local.init
  boot_disk {
    initialize_params { image = "ubuntu-os-cloud/ubuntu-2404-lts-amd64" }
  }
  network_interface {
    network = "default"
    access_config {}
  }
}
output "ip" { value = google_compute_instance.app.network_interface[0].access_config[0].nat_ip }
