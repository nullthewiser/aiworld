#requires -Version 7
<#
.SYNOPSIS
Installs the built app on a running Android emulator, or on an iOS simulator this script starts, and drives it
with Maestro (apps/web/maestro). Fails when the app does not start or its screens do not answer.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('android', 'ios')][string] $Platform,
    [Parameter(Mandatory)][string] $App,
    [string] $Flow = 'apps/web/maestro/smoke.yaml',
    [string] $Output = 'reports/mobile',
    [string] $Maestro
)
$ErrorActionPreference = 'Stop'

function Confirm-Success([string] $What) {
    if ($LASTEXITCODE) { throw "$What failed (exit $LASTEXITCODE)." }
}

if (-not $Maestro) {
    $version = '2.14.0'
    $hash = '8ec4d45b57d8fe1cabac5063fba93fe8badd1b0768a01918be2c192b28b96500'
    $folder = Join-Path ([IO.Path]::GetTempPath()) "maestro-$version"
    $zip = "$folder.zip"
    Invoke-WebRequest "https://github.com/mobile-dev-inc/maestro/releases/download/cli-$version/maestro.zip" -OutFile $zip
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $hash) { throw 'The Maestro download does not match its checksum.' }
    Expand-Archive -LiteralPath $zip -DestinationPath $folder -Force
    $Maestro = Join-Path $folder 'maestro/bin/maestro'
    chmod +x $Maestro
}

if ($Platform -eq 'android') {
    adb install -r $App
    Confirm-Success 'Installing the app'
}
else {
    $devices = xcrun simctl list devices available --json | ConvertFrom-Json
    $phone = $devices.devices.PSObject.Properties.Where({ $_.Name -like '*iOS*' }).Value.Where({ $_.name -like 'iPhone*' }) | Select-Object -Last 1
    if (-not $phone) { throw 'No iPhone simulator is available.' }
    xcrun simctl bootstatus $phone.udid -b
    Confirm-Success 'Starting the simulator'
    xcrun simctl install $phone.udid $App
    Confirm-Success 'Installing the app'
}

New-Item -ItemType Directory -Force $Output | Out-Null
& $Maestro test $Flow --format junit --output "$Output/$Platform.xml" --test-output-dir $Output
Confirm-Success 'The app check'
Write-Output "The $Platform app started and answered."
