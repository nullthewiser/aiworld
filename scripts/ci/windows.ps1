#requires -Version 7
<#
.SYNOPSIS
Windows checks: the pipeline's Pester tests here, then the .NET tests inside a Windows container.
Docker must be in Windows containers mode. Tests that need a Linux database are left to test.ps1.
#>
[CmdletBinding()]
param([string] $Image = 'mcr.microsoft.com/dotnet/sdk:10.0-nanoserver-ltsc2025')
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path "$PSScriptRoot/../..")

Import-Module Pester -MinimumVersion 5.5
$pester = Invoke-Pester -Path scripts/ci/tests -PassThru -Output Detailed
$failed = [System.Collections.Generic.List[string]]::new()
if ($pester.FailedCount) { $failed.Add("$($pester.FailedCount) Pester tests") }

# A stopped engine makes the first question fail; that is what Get-DockerEngine recovers from.
$PSNativeCommandUseErrorActionPreference = $false
Import-Module "$PSScriptRoot/Container.psm1" -Force
if ((Get-DockerEngine) -ne 'windows') { throw 'Switch Docker to Windows containers, then run this again.' }
foreach ($project in Get-ChildItem -Path services/*/tests, apps/*/tests -Filter *.csproj -Recurse -Depth 0 | Sort-Object FullName) {
    $folder = [IO.Path]::GetRelativePath($PWD, $project.DirectoryName)
    # Nano Server is a small download; its default user cannot write to the mounted source.
    docker run --rm --user ContainerAdministrator -v "${PWD}:C:\src" -w C:\src $Image dotnet test $folder --nologo --filter 'Needs!=Docker' -p:CollectCoverage=false
    if ($LASTEXITCODE -ne 0) { $failed.Add($folder) }
}
if ($failed.Count) { Write-Output "::error::Failed on Windows: $($failed -join ', ')"; exit 1 }
