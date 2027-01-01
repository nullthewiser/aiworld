variable "account_id" { type = string }
variable "zone_id" { type = string }
variable "domain" {
  type        = string
  description = "A domain on your Cloudflare account, for example example.org"
}
variable "app_name" {
  type        = string
  default     = "play"
  description = "The platform is served at <app_name>.<domain>; the admin portal at admin.<app_name>.<domain>"
}
variable "server_ip" { type = string }
variable "website_host" {
  type        = string
  default     = ""
  description = "Where the website is served, for example www.example.org. Empty leaves it alone."
}
variable "website_target" {
  type    = string
  default = "nullthewiser.github.io"
}
variable "staff_emails" {
  type    = list(string)
  default = []
}
variable "staff_email_domains" {
  type    = list(string)
  default = []
}
variable "sign_in_requests_per_10s" {
  type    = number
  default = 30
}
