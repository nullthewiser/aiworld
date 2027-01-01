#requires -Version 7
<#
.SYNOPSIS
Verifies an ai/ branch locally and, only if everything passes, publishes it as feature/; CI runs once, on its pull request.
.EXAMPLE
pwsh scripts/promote.ps1
#>
[CmdletBinding(SupportsShouldProcess)]
param([string] $Remote = 'origin', [string] $Base = 'develop')
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path "$PSScriptRoot/..")

$branch = git branch --show-current
if ($branch -notlike 'ai/*') { throw "Run this from an ai/ branch; '$branch' is not one." }
if (git status --porcelain) { throw 'Commit or stash your changes first.' }
git fetch --quiet $Remote $Base
$env:TURBO_SCM_BASE = "$Remote/$Base"

npx turbo run test build e2e --affected
& "$PSScriptRoot/quality.ps1"
if ($LASTEXITCODE) { throw 'The quality gate failed; nothing was pushed.' }
& "$PSScriptRoot/ci/test.ps1"
if ($LASTEXITCODE) { throw 'Tests or coverage failed; nothing was pushed.' }

$target = $branch -replace '^ai/', 'feature/'
if ($PSCmdlet.ShouldProcess("$Remote/$target", 'push verified work')) {
    git push $Remote "HEAD:refs/heads/$target"
    Write-Output "Pushed $target. Open the pull request into $Base."
}
