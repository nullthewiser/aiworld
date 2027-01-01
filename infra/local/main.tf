terraform {
  required_providers {
    docker = { source = "kreuzwerker/docker", version = "~> 3.0" }
  }
}
provider "docker" {}
resource "docker_image" "app" {
  name = "creature:local"
  build { context = "${path.module}/../.." }
}
resource "docker_container" "app" {
  name  = "creature-tf"
  image = docker_image.app.image_id
  ports {
    internal = 8080
    external = 8081
  }
}
