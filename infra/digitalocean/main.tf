terraform {
  required_providers {
    digitalocean = { source = "digitalocean/digitalocean", version = "~> 2.0" }
  }
}
provider "digitalocean" {} # DIGITALOCEAN_TOKEN
resource "digitalocean_droplet" "app" {
  name      = "creature"
  region    = "tor1"
  size      = "s-1vcpu-2gb"
  image     = var.machine_image
  user_data = local.init
  ssh_keys  = [digitalocean_ssh_key.admin.fingerprint]
}
output "ip" { value = digitalocean_droplet.app.ipv4_address }

resource "digitalocean_ssh_key" "admin" {
  name       = "aiworld-admin"
  public_key = var.ssh_public_key
}

variable "machine_image" {
  description = "The VM's disk image; the snapshot id of one built by infra/packer starts faster."
  type        = string
  default     = "ubuntu-24-04-x64"
}
