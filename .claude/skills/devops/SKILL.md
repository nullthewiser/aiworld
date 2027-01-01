---
name: devops
description: Change CI, containers, infrastructure or deployment. Use for .github, docker, infra or deploy scripts.
---
# DevOps

1. Pipeline logic goes in PowerShell modules with Pester tests, not in workflow YAML.
2. Keep GitHub and Gitea workflows working the same way.
3. Containers run rootless, read-only and with no extra capabilities.
4. Never silence a scanner. Fix the finding or ask.
5. Deploy scripts only show a plan until `-Apply` is given; never apply to a real account without the owner.
6. Work on an `ai/` branch, which starts no pipeline.
