#requires -Version 7
<#
.SYNOPSIS
Applies the repository's settings and branch rules from .github/rulesets. Safe to run again.
.DESCRIPTION
GitHub only, needs the gh CLI signed in as a repository admin. Gitea uses branch protection set in its UI.
.EXAMPLE
pwsh scripts/repo-settings.ps1 -Repository owner/name -WhatIf
#>
[CmdletBinding(SupportsShouldProcess)]
param([string] $Repository = 'nullthewiser/aiworld')
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

function Send-Setting {
    <#
    .SYNOPSIS
    Sends one JSON body to the GitHub API.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    param([string] $Method, [string] $Path, [object] $Body)
    if (-not $PSCmdlet.ShouldProcess("repos/$Repository$Path", $Method)) { return }
    if ($null -eq $Body) { gh api --method $Method "repos/$Repository$Path" --silent; return }
    $Body | ConvertTo-Json -Depth 10 | gh api --method $Method "repos/$Repository$Path" --input - --silent
}

Send-Setting -Method PATCH -Path '' -Body @{
    default_branch = 'develop'
    allow_squash_merge = $true; allow_merge_commit = $true; allow_rebase_merge = $false
    squash_merge_commit_title = 'PR_TITLE'; squash_merge_commit_message = 'PR_BODY'
    delete_branch_on_merge = $true; allow_update_branch = $true
    security_and_analysis = @{
        secret_scanning = @{ status = 'enabled' }
        secret_scanning_push_protection = @{ status = 'enabled' }
    }
}
Send-Setting -Method PUT -Path '/vulnerability-alerts'
Send-Setting -Method PUT -Path '/actions/permissions' -Body @{ enabled = $true; allowed_actions = 'all'; sha_pinning_required = $true }
Send-Setting -Method PUT -Path '/actions/permissions/workflow' -Body @{ default_workflow_permissions = 'read'; can_approve_pull_request_reviews = $false }

$existing = @{}
foreach ($r in gh api "repos/$Repository/rulesets" | ConvertFrom-Json) { $existing[$r.name] = $r.id }
foreach ($file in Get-ChildItem "$PSScriptRoot/../.github/rulesets" -Filter *.json) {
    $rule = Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json
    if ($existing.ContainsKey($rule.name)) { Send-Setting -Method PUT -Path "/rulesets/$($existing[$rule.name])" -Body $rule }
    else { Send-Setting -Method POST -Path '/rulesets' -Body $rule }
}
