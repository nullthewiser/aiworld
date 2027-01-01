#requires -Version 7
<#
.SYNOPSIS
Writes docs/costs.md from infra/cost/model.json.
#>
[CmdletBinding()]
param([string] $Model = "$PSScriptRoot/../infra/cost/model.json", [string] $Output = "$PSScriptRoot/../docs/costs.md")
$ErrorActionPreference = 'Stop'
Import-Module "$PSScriptRoot/cost.psm1" -Force
ConvertTo-CostPage -Model (Get-Content -LiteralPath $Model -Raw | ConvertFrom-Json) | Set-Content -LiteralPath $Output -NoNewline
