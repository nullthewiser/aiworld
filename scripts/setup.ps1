#requires -Version 7
<#
.SYNOPSIS
Prepares a development machine: tools, PowerShell modules, packages and the test browser. Safe to run again.
.EXAMPLE
pwsh scripts/setup.ps1 -CheckOnly
.EXAMPLE
pwsh scripts/setup.ps1 -IncludeAi
#>
[CmdletBinding(SupportsShouldProcess)]
param([switch] $CheckOnly, [switch] $IncludeAi)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path "$PSScriptRoot/..")
Import-Module "$PSScriptRoot/setup.psm1" -Force

$version = { param($name) if (Get-Command $name -ErrorAction SilentlyContinue) { & $name --version | Out-String } }
$platform = $IsWindows ? 'Windows' : ($IsMacOS ? 'MacOS' : 'Linux')
$status = @(Get-ToolStatus -Version $version -IncludeAi:$IncludeAi)
$status | ForEach-Object { "{0,-8} {1,-8} found {2,-10} needs {3}" -f ($_.Ready ? "ok" : "MISSING"), $_.Name, ($_.Found ? $_.Found : "none"), $_.Minimum }
if ($CheckOnly) { exit [int] ($status.Ready -contains $false) }

$manual = @(Install-Missing -Status $status -Platform $platform -Run { param($c) & $c[0] $c[1..($c.Count - 1)] })
if ($status.Ready -contains $false) {
    $manual | Write-Output
    Write-Output 'Open a new terminal once the tools are installed, then run this script again.'
    exit 1
}
foreach ($module in @{ Name = 'Pester'; Minimum = '5.5.0' }, @{ Name = 'PSScriptAnalyzer'; Minimum = '1.22.0' }) {
    if (Get-Module -ListAvailable $module.Name | Where-Object Version -GE $module.Minimum) { continue }
    if ($PSCmdlet.ShouldProcess($module.Name, 'Install-Module')) { Install-Module $module.Name -MinimumVersion $module.Minimum -Scope CurrentUser -Force -SkipPublisherCheck }
}
if ($PSCmdlet.ShouldProcess('npm packages and Chromium', 'install')) {
    npm ci
    npx playwright install chromium ffmpeg
}
Write-Output 'Ready. Start the stack with: npm run stack'
