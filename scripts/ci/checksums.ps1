#requires -Version 7
<#
.SYNOPSIS
Writes SHA256SUMS for the files of a release, by the names they are downloaded under.
.EXAMPLE
pwsh scripts/ci/checksums.ps1 -Path out
#>
[CmdletBinding()]
param([Parameter(Mandatory)][string] $Path)
$ErrorActionPreference = 'Stop'

$target = Join-Path (Resolve-Path $Path) 'SHA256SUMS'
$files = @(Get-ChildItem -LiteralPath $Path -File -Recurse | Where-Object FullName -NE $target | Sort-Object Name)
if (-not $files) { throw "No files to release under '$Path'." }
# Release assets are a flat list, so two files with one name would overwrite each other.
$repeated = @($files | Group-Object Name | Where-Object Count -GT 1)
if ($repeated) { throw "More than one file is called: $($repeated.Name -join ', ')" }

$lines = foreach ($file in $files) { '{0}  {1}' -f (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant(), $file.Name }
Set-Content -LiteralPath $target -Value (($lines -join "`n") + "`n") -NoNewline -Encoding utf8NoBOM
