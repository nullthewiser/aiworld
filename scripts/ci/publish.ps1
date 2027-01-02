#requires -Version 7
<#
.SYNOPSIS
Publishes the files in a folder as the GitHub release of a tag. With -DryRun it only says what it would do,
so a release branch finds a problem before the tag does.
.EXAMPLE
pwsh scripts/ci/publish.ps1 -Path out -Tag v0.2.0-beta.1 -Repository nullthewiser/aiworld
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $Path,
    [Parameter(Mandatory)][string] $Tag,
    [Parameter(Mandatory)][string] $Repository,
    [string] $Notes = "$PSScriptRoot/../../docs/release-notes",
    [switch] $DryRun
)
$ErrorActionPreference = 'Stop'

if ($Tag -notmatch '^v\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$') { throw "'$Tag' is not a version tag such as v0.2.0 or v0.2.0-beta.1." }
# The .appx is unsigned and only for uploading to the Microsoft Store: nobody can install it from a download.
$files = @(Get-ChildItem -LiteralPath $Path -File -Recurse | Where-Object Extension -ne '.appx' | Sort-Object Name | ForEach-Object FullName)
if (-not ($files -like '*.exe')) { throw "There is no Windows installer under '$Path'." }

$arguments = @('release', 'create', $Tag) + $files
# Written notes for this version, when there are some, come before the list of changes.
$written = Join-Path $Notes "$Tag.md"
if (Test-Path -LiteralPath $written) { $arguments += '--notes-file', (Resolve-Path $written).Path }
# A version with a suffix, such as v0.2.0-beta.1, is a pre-release and never becomes "latest".
$arguments += '--repo', $Repository, '--generate-notes', '--verify-tag', ($Tag.Contains('-') ? '--prerelease' : '--latest')

if ($DryRun) { return "gh $($arguments -join ' ')" }
gh @arguments
if ($LASTEXITCODE) { throw "gh could not create the release (exit $LASTEXITCODE)." }
