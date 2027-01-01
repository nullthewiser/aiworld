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
Import-Module "$PSScriptRoot/Container.psm1" -Force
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
$pester.CodeCoverage.Path = 'scripts/ci/*.psm1', 'scripts/setup.psm1', 'scripts/cost.psm1', 'scripts/deploy.psm1', 'scripts/db.psm1'
$pester.CodeCoverage.OutputPath = 'reports/coverage/pester.xml'
$pester.Output.Verbosity = 'Detailed'
$result = Invoke-Pester -Configuration $pester
if ($result.FailedCount) { $failures.Add("$($result.FailedCount) Pester tests failed.") }
$covered = [math]::Round($result.CodeCoverage.CoveragePercent, 2)
if ($covered -lt $Minimum) { $failures.Add("PowerShell module coverage $covered% is below $Minimum%.") }

# Tests that start their own containers (Testcontainers) talk to this machine's Docker from inside the SDK container.
$dotnetOptions = '-v', 'aiworld-nuget:/root/.nuget', '-v', '/var/run/docker.sock:/var/run/docker.sock',
    '--add-host', 'host.docker.internal:host-gateway', '-e', 'TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal'
# Each .NET test project enforces 100% line and branch coverage itself; the SDK comes from its container.
foreach ($project in Get-ChildItem -Path services/*/tests, apps/*/tests -Filter *.csproj -Recurse -Depth 0 | Sort-Object FullName) {
    $folder = [IO.Path]::GetRelativePath($PWD, $project.DirectoryName).Replace('\', '/')
    Invoke-Container -Image mcr.microsoft.com/dotnet/sdk:10.0 -Command 'dotnet', 'test', $folder, '--nologo', '--logger', "junit;LogFilePath=/src/reports/tests/$($project.BaseName).xml" -Option $dotnetOptions
    if ($LASTEXITCODE -ne 0) { $failures.Add(".NET tests or coverage failed in $folder.") }
}

Build-TestImage -Tag aiworld-lua-test -Dockerfile docker/lua-test.Dockerfile
if ($LASTEXITCODE -eq 0) { Invoke-Container -Image aiworld-lua-test -Command 'sh', 'adapters/luanti/tests/run.sh' -Option '--user', 'root' }
if ($LASTEXITCODE -ne 0) { $failures.Add('Lua tests or coverage failed in adapters/luanti.') }

foreach ($p in Get-UntestedProject -Root $PWD) { $failures.Add($p) }

if ($env:GITHUB_STEP_SUMMARY) {
    $summary = @('## Tests and coverage', '') + ($failures.Count ? ($failures | ForEach-Object { "- :x: $_" }) : '- all passed')
    $summary | Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY
}
if ($failures.Count) { $failures | ForEach-Object { Write-Output "::error::$_" }; exit 1 }
