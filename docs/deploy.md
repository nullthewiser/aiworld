# Deployment targets

Choose one with `pwsh scripts/deploy.ps1 -Target <name>`. Cloud targets show the plan; add `-Apply` to create it.
Everything after `--` is passed on, for example `-- -var-file=mine.tfvars`. Run the script with no target to list them.

| Target | What runs | Reached through | Cost shape |
| --- | --- | --- | --- |
| `local` | the whole stack | your computer or home network | none |
| `kubernetes` | the whole stack | your cluster's ingress | your cluster |
| `digitalocean` | the single app | the server's address | one small server |
| `gcp` | the single app | Google load balancer | server, load balancer and NAT |
| `aws` | the single app | CloudFront, web firewall, internal load balancer | container, load balancer, firewall and three private endpoints |

**Single app** means the image built by the root `Dockerfile`: the shared animal and the web screens. Sign-in,
accounts and the game server are only in `local` and `kubernetes`.

The `aws` and `gcp` targets are billed for more parts than one server. Price them with the vendor's calculator
before applying. Neither has been applied to a real account yet: they pass `validate` and the security scan.

## AWS
1. In AWS Certificate Manager, get a certificate for your domain in **us-east-1** and another in your region.
2. `pwsh scripts/deploy.ps1 -Target aws -Apply -- -var domain=play.example.org -var certificate_arn=<us-east-1 arn> -var balancer_certificate_arn=<regional arn> -var image_tag=v1`
3. Push the image to the `repository` output with that tag (`docker build`, `docker tag`, `docker push`, after
   `aws ecr get-login-password`). The container starts once it is there.
4. Point your domain at the `address` output.

The container has no route to the internet, so it cannot call outside AI providers or sign-in services.

## Google Cloud
`pwsh scripts/deploy.ps1 -Target gcp -Apply -- -var project=<id> -var image=<public image> -var ssh_public_key="<key>" -var domain=play.example.org`

Point the domain at the `ip` output. Without `domain` it serves plain HTTP, for a trial only. There is no public
SSH: use `gcloud compute ssh creature --tunnel-through-iap`. The release workflow's SSH deploy does not reach it.

## DigitalOcean
`pwsh scripts/deploy.ps1 -Target digitalocean -Apply -- -var image=<public image> -var ssh_public_key="<key>"`

## VM image
`packer init infra/packer`, then `packer build` (see the top of `infra/packer/creature.pkr.hcl`) makes an image
with Docker and security updates in place, for DigitalOcean or Google Cloud. Pass it as `-var machine_image=...`.
No image has been built against a real account yet.


## Labels for dashboards
Published images carry the standard OCI labels (source, revision, version, licence). Every workload in the Helm chart
carries Kubernetes' recommended `app.kubernetes.io/` labels, so costs and health can be grouped by component and
release. The `infra` pipeline fails if a workload is missing one (`scripts/chart-check.mjs`).
