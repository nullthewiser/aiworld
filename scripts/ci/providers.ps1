#requires -Version 7
<#
.SYNOPSIS
Asks each cloud provider's published address for a chat without a key. Nothing is spent. A refusal (401, 403 and
the like) shows the address is there; "not found" or no answer shows that a player choosing it would fail.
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

foreach ($entry in (Get-Content $List -Raw | ConvertFrom-Json).PSObject.Properties) {
    if ($entry.Value.kind -notin 'cloud', 'platform') { continue }
    $url = $entry.Value.url
    foreach ($part in $fill.Keys) { $url = $url.Replace($part, $fill[$part]) }
    if ($url -match '\{') { Write-Output "skipped  $($entry.Name): the address depends on the account"; continue }
    try {
        $status = [int](Invoke-WebRequest "$url/chat/completions" -Method Post -ContentType 'application/json' -Body $body -SkipHttpErrorCheck -TimeoutSec 30).StatusCode
    }
    catch {
        $status = 0
    }
    $there = $status -notin 0, 404, 405, 410
    Write-Output ('{0,-8} {1}: {2} from {3}' -f ($there ? 'there' : 'MISSING'), $entry.Name, ($status ? $status : 'no answer'), $url)
    if (-not $there) { $missing += $entry.Name }
}

if ($missing) { throw "No chat endpoint at the address of: $($missing -join ', ')" }
