#requires -Version 7
<#
.SYNOPSIS
Backs up or restores the local stack's databases.
.EXAMPLE
pwsh scripts/db.ps1 backup
pwsh scripts/db.ps1 restore backups/20270101-120000
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)] [ValidateSet('backup', 'restore')] [string] $Action,
    [string] $Folder
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path "$PSScriptRoot/..")
Import-Module "$PSScriptRoot/db.psm1" -Force
$docker = { param($Arguments) docker @Arguments }
if ($Action -eq 'backup') { Backup-StackDatabase -Docker $docker; return }
if (-not $Folder) { throw 'Say which backup folder to restore.' }
Restore-StackDatabase -Docker $docker -Folder $Folder
