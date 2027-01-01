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
  image     = "ubuntu-24-04-x64"
  user_data = local.init
}
output "ip" { value = digitalocean_droplet.app.ipv4_address }
