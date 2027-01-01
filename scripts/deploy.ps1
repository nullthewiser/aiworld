#requires -Version 7
<#
.SYNOPSIS
Deploys to the target you choose. Cloud targets only show the plan until you add -Apply.
.EXAMPLE
pwsh scripts/deploy.ps1
.EXAMPLE
pwsh scripts/deploy.ps1 -Target gcp -Apply -- -var-file=mine.tfvars
#>
[CmdletBinding()]
param([string] $Target, [switch] $Apply, [Parameter(ValueFromRemainingArguments)] [string[]] $Extra = @())
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path "$PSScriptRoot/..")
Import-Module "$PSScriptRoot/deploy.psm1" -Force

if (-not $Target) {
    (Get-DeployTarget).GetEnumerator() | Sort-Object Key | ForEach-Object { '{0,-13} {1}' -f $_.Key, $_.Value.about }
    return
}
$chosen = Get-DeployTarget -Name $Target
foreach ($tool in $chosen.needs) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "Install $tool first (see docs/prerequisites.md)." }
}
foreach ($command in Get-DeployCommand -Target $chosen -Apply:$Apply -Extra $Extra) {
    $name, $rest = $command
    & $name @rest
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
