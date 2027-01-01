variable "name" {
  type    = string
  default = "creature"
}
variable "region" {
  type    = string
  default = "ca-central-1"
}
variable "domain" {
  description = "The host name players use. Point it at the address in the 'address' output."
  type        = string
}
variable "certificate_arn" {
  description = "An ACM certificate for the domain, in us-east-1 (CloudFront reads certificates from there)."
  type        = string
}
variable "balancer_certificate_arn" {
  description = "An ACM certificate for the same domain in the region you deploy to, for the load balancer."
  type        = string
}
variable "image_tag" {
  description = "The tag you pushed to the repository in the 'repository' output. Tags cannot be overwritten."
  type        = string
}
