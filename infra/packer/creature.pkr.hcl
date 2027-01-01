# A VM image with Docker and security updates already in place, so a new server starts fast and installs nothing.
#   packer init infra/packer
#   packer build -only='digitalocean.app' infra/packer                       (DIGITALOCEAN_TOKEN)
#   packer build -only='googlecompute.app' -var gcp_project=<id> infra/packer
packer {
  required_plugins {
    digitalocean  = { source = "github.com/digitalocean/digitalocean", version = "~> 1.0" }
    googlecompute = { source = "github.com/hashicorp/googlecompute", version = "~> 1.0" }
  }
}

variable "gcp_project" {
  type    = string
  default = ""
}
variable "gcp_zone" {
  type    = string
  default = "northamerica-northeast1-a"
}
variable "do_token" {
  type      = string
  sensitive = true
  default   = env("DIGITALOCEAN_TOKEN")
}
locals {
  name = "creature-${formatdate("YYYYMMDD-hhmm", timestamp())}"
}

source "digitalocean" "app" {
  api_token     = var.do_token
  image         = "ubuntu-24-04-x64"
  region        = "tor1"
  size          = "s-1vcpu-1gb"
  ssh_username  = "root"
  snapshot_name = local.name
}
source "googlecompute" "app" {
  project_id          = var.gcp_project
  zone                = var.gcp_zone
  source_image_family = "ubuntu-2404-lts-amd64"
  ssh_username        = "packer"
  image_name          = local.name
  image_family        = "creature"
}

build {
  sources = ["source.digitalocean.app", "source.googlecompute.app"]
  provisioner "shell" {
    execute_command = "sudo sh -c '{{ .Vars }} {{ .Path }}'"
    script          = "${path.root}/harden.sh"
  }
}
