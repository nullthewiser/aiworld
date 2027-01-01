#requires -Version 7
<#
.SYNOPSIS
Load tests the running stack with k6 (in Docker) and records what each container used.
.EXAMPLE
pwsh scripts/load.ps1 -Profile smoke
.EXAMPLE
pwsh scripts/load.ps1 -Profile stress -Peak 50
#>
[CmdletBinding()]
param([ValidateSet('smoke', 'load', 'stress')] [string] $Profile = 'smoke', [int] $Peak = 20, [double] $Think = 2)
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path "$PSScriptRoot/..")
New-Item -ItemType Directory -Force reports/load | Out-Null
$run = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() % 100000
$samples = "reports/load/$Profile-containers.csv"

$sampler = Start-ThreadJob -ArgumentList (Join-Path $PWD $samples) -ScriptBlock {
    param($file)
    'time,name,cpu,memory' | Set-Content -LiteralPath $file
    while ($true) {
        docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' |
            ForEach-Object { "$([DateTime]::UtcNow.ToString('o')),$_" } | Add-Content -LiteralPath $file
        Start-Sleep -Seconds 2
    }
}
try {
    Get-Content -LiteralPath load/play.js -Raw |
        docker run --rm -i --network host -v "${PWD}/reports/load:/out" -e "PROFILE=$Profile" -e "PEAK=$Peak" -e "THINK=$Think" -e "RUN=$run" `
            --user 0 grafana/k6:1.3.0 run --summary-export "/out/$Profile.json" -
    $code = $LASTEXITCODE
}
finally {
    $sampler | Stop-Job -PassThru | Remove-Job
}
Write-Output "Results: reports/load/$Profile.json and $samples"
exit $code
