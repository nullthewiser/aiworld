variable "image" { type = string }
variable "ssh_public_key" { type = string }
locals {
  init = templatefile("${path.module}/../cloud-init.sh.tftpl", { image = var.image, ssh_public_key = var.ssh_public_key })
}

variable "admin_cidr" {
  description = "The only addresses allowed to reach SSH, such as your own as 203.0.113.7/32."
  type        = string
  validation {
    condition     = can(cidrhost(var.admin_cidr, 0)) && !endswith(var.admin_cidr, "/0")
    error_message = "admin_cidr must be a network that is narrower than the whole internet."
  }
}
