#requires -Version 7
<#
.SYNOPSIS
Load tests the running stack with k6 (in Docker) and records what each container used.
.EXAMPLE
pwsh scripts/load.ps1 -Scenario smoke
.EXAMPLE
pwsh scripts/load.ps1 -Scenario stress -Peak 50
#>
[CmdletBinding()]
param([ValidateSet('smoke', 'load', 'stress')] [string] $Scenario = 'smoke', [int] $Peak = 20, [double] $Think = 2, [string] $Ramp = '30s', [string] $Hold = '2m')
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path "$PSScriptRoot/..")
New-Item -ItemType Directory -Force reports/load | Out-Null
$run = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() % 100000
$samples = "reports/load/$Scenario-containers.csv"

$file = Join-Path $PWD $samples
$sampler = Start-ThreadJob -ScriptBlock {
    $file = $using:file
    'time,name,cpu,memory' | Set-Content -LiteralPath $file
    while ($true) {
        docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' |
            ForEach-Object { "$([DateTime]::UtcNow.ToString('o')),$_" } | Add-Content -LiteralPath $file
        Start-Sleep -Seconds 2
    }
}
try {
    Get-Content -LiteralPath load/play.js -Raw |
        docker run --rm -i --network host -v "${PWD}/reports/load:/out" -e "PROFILE=$Scenario" -e "PEAK=$Peak" -e "THINK=$Think" -e "RUN=$run" -e "RAMP=$Ramp" -e "HOLD=$Hold" `
            --user 0 grafana/k6:1.3.0 run --summary-export "/out/$Scenario.json" -
    $code = $LASTEXITCODE
}
finally {
    $sampler | Stop-Job -PassThru | Remove-Job
}
Write-Output "Results: reports/load/$Scenario.json and $samples"
exit $code
