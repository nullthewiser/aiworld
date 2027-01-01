# The single app behind a load balancer, with nothing reachable or reaching out directly:
#   players -> CloudFront (HTTPS, web firewall) -> internal load balancer -> container in a private subnet.
# The container has no route to the internet; it reaches AWS itself through private endpoints.
terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}
provider "aws" { region = var.region }
# CloudFront's web firewall can only be created here.
provider "aws" {
  alias  = "global"
  region = "us-east-1"
}
data "aws_availability_zones" "up" { state = "available" }

resource "aws_vpc" "app" {
  cidr_block           = "10.20.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags                 = { Name = var.name }
}
# CloudFront needs the VPC to have a gateway; no route leads to it.
resource "aws_internet_gateway" "app" { vpc_id = aws_vpc.app.id }
resource "aws_subnet" "private" {
  vpc_id            = aws_vpc.app.id
  cidr_block        = "10.20.1.0/24"
  availability_zone = data.aws_availability_zones.up.names[0]
  tags              = { Name = "${var.name}-private" }
}
resource "aws_route_table" "private" { vpc_id = aws_vpc.app.id }
resource "aws_route_table_association" "private" {
  subnet_id      = aws_subnet.private.id
  route_table_id = aws_route_table.private.id
}

resource "aws_security_group" "balancer" {
  name        = "${var.name}-balancer"
  description = "Load balancer: from CloudFront, to the app"
  vpc_id      = aws_vpc.app.id
}
resource "aws_security_group" "app" {
  name        = "${var.name}-app"
  description = "App: from the load balancer, to private endpoints and its disk"
  vpc_id      = aws_vpc.app.id
}
resource "aws_security_group" "private" {
  name        = "${var.name}-private"
  description = "Endpoints and disk: from the app only"
  vpc_id      = aws_vpc.app.id
}
data "aws_ec2_managed_prefix_list" "cloudfront" { name = "com.amazonaws.global.cloudfront.origin-facing" }
resource "aws_vpc_security_group_ingress_rule" "balancer" {
  security_group_id = aws_security_group.balancer.id
  description       = "CloudFront"
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}
resource "aws_vpc_security_group_egress_rule" "balancer" {
  security_group_id            = aws_security_group.balancer.id
  description                  = "App"
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = 8080
  to_port                      = 8080
}
resource "aws_vpc_security_group_ingress_rule" "app" {
  security_group_id            = aws_security_group.app.id
  description                  = "Load balancer"
  referenced_security_group_id = aws_security_group.balancer.id
  ip_protocol                  = "tcp"
  from_port                    = 8080
  to_port                      = 8080
}
resource "aws_vpc_security_group_egress_rule" "app" {
  for_each                     = { https = 443, disk = 2049 }
  security_group_id            = aws_security_group.app.id
  description                  = each.key
  referenced_security_group_id = aws_security_group.private.id
  ip_protocol                  = "tcp"
  from_port                    = each.value
  to_port                      = each.value
}
resource "aws_vpc_security_group_egress_rule" "images" {
  security_group_id = aws_security_group.app.id
  description       = "Image layers, which the registry keeps in S3"
  prefix_list_id    = aws_vpc_endpoint.s3.prefix_list_id
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}
resource "aws_vpc_security_group_ingress_rule" "private" {
  for_each                     = { https = 443, disk = 2049 }
  security_group_id            = aws_security_group.private.id
  description                  = each.key
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = each.value
  to_port                      = each.value
}

resource "aws_vpc_endpoint" "s3" {
  vpc_id          = aws_vpc.app.id
  service_name    = "com.amazonaws.${var.region}.s3"
  route_table_ids = [aws_route_table.private.id]
}
resource "aws_vpc_endpoint" "private" {
  for_each            = toset(["ecr.api", "ecr.dkr", "logs"])
  vpc_id              = aws_vpc.app.id
  service_name        = "com.amazonaws.${var.region}.${each.key}"
  vpc_endpoint_type   = "Interface"
  private_dns_enabled = true
  subnet_ids          = [aws_subnet.private.id]
  security_group_ids  = [aws_security_group.private.id]
}
