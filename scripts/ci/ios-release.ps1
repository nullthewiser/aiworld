#requires -Version 7
<#
.SYNOPSIS
Archives the iOS app and uploads it to App Store Connect, where it appears in TestFlight. Run in apps/web after
"npx cap add ios", on macOS. Without an App Store Connect key it does nothing.
Secrets: APPSTORE_KEY (the .p8 text), APPSTORE_KEY_ID, APPSTORE_ISSUER_ID, APPLE_TEAM_ID.
#>
[CmdletBinding()]
param([int] $BuildNumber = [int]($env:GITHUB_RUN_NUMBER ?? 1))
$ErrorActionPreference = 'Stop'

if (-not $env:APPSTORE_KEY) { Write-Output 'No App Store Connect key: nothing is uploaded.'; return }
foreach ($name in 'APPSTORE_KEY_ID', 'APPSTORE_ISSUER_ID', 'APPLE_TEAM_ID') {
    if (-not [Environment]::GetEnvironmentVariable($name)) { throw "Uploading also needs $name." }
}
$work = New-Item -ItemType Directory -Force (Join-Path ([IO.Path]::GetTempPath()) "ios-$([guid]::NewGuid())")
try {
    $key = Join-Path $work 'key.p8'
    Set-Content -LiteralPath $key -Value $env:APPSTORE_KEY
    $options = Join-Path $work 'export.plist'
    Set-Content -LiteralPath $options -Value @"
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$env:APPLE_TEAM_ID</string>
</dict></plist>
"@
    $signing = '-allowProvisioningUpdates', '-authenticationKeyPath', $key, '-authenticationKeyID', $env:APPSTORE_KEY_ID, '-authenticationKeyIssuerID', $env:APPSTORE_ISSUER_ID
    $archive = Join-Path $work 'App.xcarchive'
    xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'generic/platform=iOS' -archivePath $archive "DEVELOPMENT_TEAM=$env:APPLE_TEAM_ID" "CURRENT_PROJECT_VERSION=$BuildNumber" @signing archive
    if ($LASTEXITCODE) { throw "The iOS archive failed (exit $LASTEXITCODE)." }
    xcodebuild -exportArchive -archivePath $archive -exportOptionsPlist $options -exportPath (Join-Path $work 'out') @signing
    if ($LASTEXITCODE) { throw "The iOS upload failed (exit $LASTEXITCODE)." }
}
finally { Remove-Item -LiteralPath $work -Recurse -Force }
Write-Output 'Uploaded to App Store Connect.'
