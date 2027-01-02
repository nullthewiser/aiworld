#requires -Version 7
<#
.SYNOPSIS
Hands the signing secrets that exist to the build, under the names electron-builder reads. A secret that is not
set is left out, so the build stays unsigned instead of failing on an empty value.
.EXAMPLE
pwsh scripts/ci/signing.ps1 -Platform windows
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('windows', 'macos', 'linux')][string] $Platform,
    [string] $Out = $env:GITHUB_ENV,
    [string] $Package = "$PSScriptRoot/../../apps/desktop/package.json"
)
$ErrorActionPreference = 'Stop'

# What the secret is called in the repository, and what the builder calls it.
$names = @{
    windows = [ordered]@{ WINDOWS_CERTIFICATE = 'WIN_CSC_LINK'; WINDOWS_CERTIFICATE_PASSWORD = 'WIN_CSC_KEY_PASSWORD' }
    macos   = [ordered]@{
        APPLE_CERTIFICATE = 'CSC_LINK'; APPLE_CERTIFICATE_PASSWORD = 'CSC_KEY_PASSWORD'
        APPLE_ID = 'APPLE_ID'; APPLE_APP_PASSWORD = 'APPLE_APP_SPECIFIC_PASSWORD'; APPLE_TEAM_ID = 'APPLE_TEAM_ID'
    }
    linux   = [ordered]@{}
}[$Platform]

# Azure Artifact Signing keeps the key in Microsoft's service, so there is no certificate file to hand over.
$login = 'AZURE_TENANT_ID', 'AZURE_CLIENT_ID', 'AZURE_CLIENT_SECRET'
$settings = [ordered]@{ AZURE_SIGNING_ENDPOINT = 'endpoint'; AZURE_SIGNING_ACCOUNT = 'codeSigningAccountName'; AZURE_SIGNING_PROFILE = 'certificateProfileName'; AZURE_SIGNING_PUBLISHER = 'publisherName' }
$cloud = @($login) + @($settings.Keys)
if ($Platform -eq 'windows' -and @($cloud | Where-Object { [Environment]::GetEnvironmentVariable($_) })) {
    $missing = @($cloud | Where-Object { -not [Environment]::GetEnvironmentVariable($_) })
    if ($missing) { throw "Cloud signing also needs: $($missing -join ', ')" }
    $file = Get-Content -LiteralPath $Package -Raw | ConvertFrom-Json -AsHashtable
    $options = @{}
    foreach ($name in $settings.Keys) { $options[$settings[$name]] = [Environment]::GetEnvironmentVariable($name) }
    $file.build.win = @{ azureSignOptions = $options }
    Set-Content -LiteralPath $Package -Value ($file | ConvertTo-Json -Depth 10)
    foreach ($name in $login) { Add-Content -LiteralPath $Out -Value "$name=$([Environment]::GetEnvironmentVariable($name))" }
    Write-Output 'The Windows build will be signed with the cloud signing service.'
    return
}

$given = @($names.Keys | Where-Object { [Environment]::GetEnvironmentVariable($_) })
if (-not $given) { Write-Output "No signing secrets for ${Platform}: the build is not signed."; return }
# Half a set would sign nothing, or sign without notarising, and look as if it had worked.
$missing = @($names.Keys | Where-Object { $_ -notin $given })
if ($missing) { throw "Signing for $Platform also needs: $($missing -join ', ')" }

foreach ($secret in $names.Keys) {
    Add-Content -LiteralPath $Out -Value "$($names[$secret])=$([Environment]::GetEnvironmentVariable($secret).Trim() -replace '\r?\n', '')"
}
Write-Output "The $Platform build will be signed."
