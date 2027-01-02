#requires -Version 7
<#
.SYNOPSIS
The whole quality gate, identical on your machine, GitHub and Gitea. Needs Node, PowerShell 7 and Docker.
.EXAMPLE
pwsh scripts/quality.ps1
.EXAMPLE
pwsh scripts/quality.ps1 secrets audit
#>
[CmdletBinding()]
param([Parameter(ValueFromRemainingArguments)] [string[]] $Check)
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path "$PSScriptRoot/..")

Import-Module "$PSScriptRoot/ci/Container.psm1" -Force

$checks = [ordered]@{
    suppressions = { node scripts/no-suppressions.mjs }
    evals        = { node scripts/evals.mjs check }
    types        = { npx vue-tsc -p tsconfig.json; if ($LASTEXITCODE -eq 0) { npx tsc -p apps/backend/tsconfig.json --noEmit; if ($LASTEXITCODE -eq 0) { npx tsc -p apps/local/tsconfig.json --noEmit } } }
    lint         = { npx eslint . --max-warnings 0 }
    powershell   = {
        Import-Module PSScriptAnalyzer
        Import-Module ./scripts/ci/Analyzer.psm1 -Force
        $found = @(Find-ScriptProblem -Path scripts)
        $found | Format-Table ScriptName, Line, RuleName, Message -Wrap | Out-String | Write-Output
        $global:LASTEXITCODE = [int] ($found.Count -gt 0)
    }
    duplication  = { npx jscpd apps packages services scripts clients adapters --min-tokens 60 --threshold 0 --ignore '**/node_modules/**,**/dist/**,**/bin/**,**/obj/**,**/android/**,**/ios/**,**/protos/**,**/*.json,**/build/**,apps/desktop/local/**' --reporters console }
    unused       = { npx knip }
    audit        = { npm audit --audit-level=low }
    dotnet       = {
        foreach ($service in 'gateway', 'identity') {
            Invoke-Container -Image mcr.microsoft.com/dotnet/sdk:10.0 -Command @('dotnet', 'build', "services/$service", '-c', 'Release')
            if ($LASTEXITCODE -ne 0) { break }
        }
    }
    secrets      = { Invoke-Container -Image ghcr.io/gitleaks/gitleaks:v8.30.1 -Command @('git', '/src', '--redact', '--no-banner') }
    sast         = { Invoke-Container -Image semgrep/semgrep:latest -Command @('semgrep', 'scan', '--config', 'p/default', '--config', 'p/typescript', '--config', 'p/csharp', '--config', 'p/dockerfile', '--config', 'p/secrets', '--error', '--metrics=off', '--exclude', 'node_modules', '--exclude', 'dist', '--exclude', 'protos') }
    trivy        = { Invoke-Container -Image aquasec/trivy:latest -Command @('fs', '--scanners', 'vuln,misconfig,secret', '--severity', 'HIGH,CRITICAL', '--exit-code', '1', '--skip-dirs', '**/node_modules', '--skip-dirs', '**/bin', '--skip-dirs', '**/obj', '/src') }
    osv          = { Invoke-Container -Image ghcr.io/google/osv-scanner:latest -Command @('scan', 'source', '--lockfile=/src/package-lock.json') }
}

$names = $Check ? $Check : @($checks.Keys)
$failed = foreach ($name in $names) {
    if (-not $checks.Contains($name)) { throw "Unknown check '$name'. Known: $($checks.Keys -join ', ')" }
    Write-Information "== $name" -InformationAction Continue
    $global:LASTEXITCODE = 0
    & $checks[$name] | Out-Host
    if ($LASTEXITCODE -ne 0) { $name }
}
if ($failed) { Write-Output "FAILED: $($failed -join ' ')"; exit 1 }
Write-Output 'quality gate passed'
