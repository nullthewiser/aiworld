#requires -Version 7
<#
.SYNOPSIS
Applies the pull request rules to the current CI event (GitHub or Gitea).
#>
[CmdletBinding()]
param([string] $EventPath = $env:GITHUB_EVENT_PATH)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Import-Module "$PSScriptRoot/PrCheck.psm1" -Force

$pr = (Get-Content -LiteralPath $EventPath -Raw | ConvertFrom-Json).pull_request
$range = "$($pr.base.sha)...$($pr.head.sha)"
$files = git diff --numstat --no-renames $range | ForEach-Object {
    $added, $deleted, $path = $_ -split "`t"
    # Binary files report "-".
    [pscustomobject]@{ Path = $path; Changed = ($added -eq '-' ? 0 : [int] $added + [int] $deleted) }
}
$messages = (git log --format='%B%x00' "$($pr.base.sha)..$($pr.head.sha)") -join "`n" -split "`0"
$problems = @(Test-PullRequest -Title $pr.title -Body $pr.body -Files $files -CommitMessages $messages -Bot:($pr.user.type -eq 'Bot') -Head $pr.head.ref -Base $pr.base.ref)
if ($problems) {
    $problems | ForEach-Object { Write-Output "::error::$_" }
    exit 1
}
Write-Output 'Pull request rules passed.'
