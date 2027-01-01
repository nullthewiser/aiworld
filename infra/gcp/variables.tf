variable "project" { type = string }
variable "name" {
  type    = string
  default = "creature"
}
variable "region" {
  type    = string
  default = "northamerica-northeast1"
}
variable "domain" {
  description = "The host name players use, for HTTPS. Empty serves plain HTTP on the address, for a trial only."
  type        = string
  default     = ""
}
variable "image" { type = string }
variable "machine_image" {
  description = "The VM's disk image; \"<project>/creature\" for one built by infra/packer."
  type        = string
  default     = "ubuntu-os-cloud/ubuntu-2404-lts-amd64"
}
variable "ssh_public_key" { type = string }
locals {
  init = templatefile("${path.module}/../cloud-init.sh.tftpl", { image = var.image, ssh_public_key = var.ssh_public_key })
}
output "ip" { value = google_compute_global_address.app.address }
