#requires -Version 7
<#
.SYNOPSIS
Runs the unit tests and the pipeline's own Pester tests, writes JUnit and coverage reports to reports/,
and fails on test failures, coverage below the minimum, or projects without tests.
#>
[CmdletBinding()]
param([double] $Minimum = 100)
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path "$PSScriptRoot/../..")
Import-Module "$PSScriptRoot/Coverage.psm1" -Force
$failures = [System.Collections.Generic.List[string]]::new()
New-Item -ItemType Directory -Force reports/tests, reports/coverage | Out-Null

npx c8 --all --reports-dir reports/coverage --reporter cobertura --reporter html --reporter text `
    --include 'apps/*/src/**/*.ts' --include 'apps/server/*.ts' --include 'apps/desktop/*.js' --include 'packages/*/src/**/*.ts' `
    mocha 'packages/*/test/**/*.ts' 'apps/*/test/**/*.test.ts' 'apps/desktop/test/*.test.js' `
    --reporter xunit --reporter-option 'output=reports/tests/unit.xml'
if ($LASTEXITCODE -ne 0) { $failures.Add('Unit tests failed (reports/tests/unit.xml).') }
foreach ($p in Test-Coverage -Report reports/coverage/cobertura-coverage.xml -Minimum $Minimum) { $failures.Add("TypeScript $p") }

Import-Module Pester -MinimumVersion 5.5
$pester = New-PesterConfiguration
$pester.Run.Path = 'scripts/ci/tests'
$pester.Run.PassThru = $true
$pester.TestResult.Enabled = $true
$pester.TestResult.OutputFormat = 'JUnitXml'
$pester.TestResult.OutputPath = 'reports/tests/pester.xml'
$pester.CodeCoverage.Enabled = $true
$pester.CodeCoverage.Path = 'scripts/ci/*.psm1', 'scripts/setup.psm1', 'scripts/cost.psm1'
$pester.CodeCoverage.OutputPath = 'reports/coverage/pester.xml'
$pester.Output.Verbosity = 'Detailed'
$result = Invoke-Pester -Configuration $pester
if ($result.FailedCount) { $failures.Add("$($result.FailedCount) Pester tests failed.") }
$covered = [math]::Round($result.CodeCoverage.CoveragePercent, 2)
if ($covered -lt $Minimum) { $failures.Add("PowerShell module coverage $covered% is below $Minimum%.") }

foreach ($p in Get-UntestedProject -Root $PWD) { $failures.Add($p) }

if ($env:GITHUB_STEP_SUMMARY) {
    $summary = @('## Tests and coverage', '') + ($failures.Count ? ($failures | ForEach-Object { "- :x: $_" }) : '- all passed')
    $summary | Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY
}
if ($failures.Count) { $failures | ForEach-Object { Write-Output "::error::$_" }; exit 1 }
