# Prerequisites

Install only what your target needs.

Quickest way: install PowerShell 7, then `pwsh scripts/setup.ps1` (add `-IncludeAi` for Ollama, `-CheckOnly` to only
look). It installs with winget or Homebrew and lists what Linux users must install by hand.

## Everyone
| Tool | Version | Check |
| --- | --- | --- |
| Git | recent | `git --version` |
| Node.js | 24 or newer (Capacitor 9 requires it) | `node -v` |
| npm | ships with Node | `npm -v` |

## By task
| Task | Also needed |
| --- | --- |
| End to end tests | Chromium: `npx playwright install --with-deps chromium` |
| Local AI (optional) | Ollama with a chat model pulled |
| Hosted AI (optional) | an API key from your provider |
| Containers | Docker with Compose v2 |
| VS Code | the extensions the repo recommends |
| Visual Studio | a release that opens `.slnx`, with the Node.js development workload |
| Infrastructure | OpenTofu or Terraform |
| Desktop installers | build on the OS you target (Windows, macOS, Linux) |
| Android | Android Studio or SDK (platform 36), JDK 21 |
| iOS | macOS with the Xcode version Capacitor 9 requires |
| Xbox | Windows, Visual Studio UWP workload, .NET 10 SDK; ID@Xbox to publish |
| Steam | Steamworks account, App ID, depot ID, a dedicated build login |
| PlayStation | PlayStation Partners approval; no build path in this repo |

## Accounts and secrets (CI)
Set these in repository settings. Never commit them.

| Name | Kind | Used for |
| --- | --- | --- |
| `REGISTRY`, `REGISTRY_TOKEN` | variable, secret | image registry other than ghcr.io |
| `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` | variable, variable, secret | deploy over SSH |
| `CI_E2E_IMAGE` | variable | your own test job image |
| `STEAM_USERNAME`, `STEAM_CONFIG_VDF`, `STEAM_APP_ID` | secret, secret, variable | Steam upload |
| `DIGITALOCEAN_TOKEN`, AWS or Google credentials | local environment | `tofu apply` |

## Contributing

PowerShell 7.4 or newer (`winget install Microsoft.PowerShell`), and the modules
`Install-Module Pester -MinimumVersion 5.5` and `Install-Module PSScriptAnalyzer`.
