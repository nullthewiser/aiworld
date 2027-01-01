variable "image" { type = string }
variable "ssh_public_key" { type = string }
locals {
  init = templatefile("${path.module}/../cloud-init.sh.tftpl", { image = var.image, ssh_public_key = var.ssh_public_key })
}
