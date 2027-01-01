#requires -Version 7
<#
.SYNOPSIS
Asks each cloud provider's published address for a chat without a key. Nothing is spent. A refusal (401, 403 and
the like) shows the address is there. Some providers answer "not found" for an unknown model, so that is checked
against the model list too. Neither answering shows that a player choosing it would fail.
It cannot show that a real account works.
.EXAMPLE
pwsh scripts/ci/providers.ps1
#>
[CmdletBinding()]
param([string] $List = "$PSScriptRoot/../../packages/domain/rules/providers.json")
$ErrorActionPreference = 'Stop'

# Stand-ins for the parts of an address that belong to one account. Foundry's host name is the account, so it is left out.
$fill = @{ '{region}' = 'us-east-1'; '{location}' = 'global'; '{project}' = 'example'; '{account}' = '0' * 32 }
$body = '{"model":"none","messages":[{"role":"user","content":"hi"}]}'
$missing = @()

# The status an address answers with, or 0 when nothing answers.
function Get-Status([string] $Uri, [hashtable] $Options = @{}) {
    try { return [int](Invoke-WebRequest $Uri -SkipHttpErrorCheck -TimeoutSec 30 @Options).StatusCode }
    catch { return 0 }
}

foreach ($entry in (Get-Content $List -Raw | ConvertFrom-Json).PSObject.Properties) {
    if ($entry.Value.kind -notin 'cloud', 'platform') { continue }
    $url = $entry.Value.url
    foreach ($part in $fill.Keys) { $url = $url.Replace($part, $fill[$part]) }
    if ($url -match '\{') { Write-Output "skipped  $($entry.Name): the address depends on the account"; continue }
    $status = Get-Status "$url/chat/completions" @{ Method = 'Post'; ContentType = 'application/json'; Body = $body }
    if ($status -eq 404 -and (Get-Status "$url/models") -notin 0, 404) { $status = '404 for an unknown model' }
    $there = "$status" -notin '0', '404', '405', '410'
    Write-Output ('{0,-8} {1}: {2} from {3}' -f ($there ? 'there' : 'MISSING'), $entry.Name, ($status ? $status : 'no answer'), $url)
    if (-not $there) { $missing += $entry.Name }
}

if ($missing) { throw "No chat endpoint at the address of: $($missing -join ', ')" }
