#requires -Version 7
<#
.SYNOPSIS
Builds the Android app bundle a store takes, and signs it when the upload key is set. Run in apps/web after
"npx cap add android". Secrets: ANDROID_KEYSTORE (base64), ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS.
#>
[CmdletBinding()]
param([string] $Project = 'android', [int] $VersionCode = [int]($env:GITHUB_RUN_NUMBER ?? 1))
$ErrorActionPreference = 'Stop'

$gradle = Join-Path $Project 'app/build.gradle'
$text = Get-Content -LiteralPath $gradle -Raw
if ($text -notmatch 'versionCode \d+') { throw "No versionCode in $gradle." }
# A store refuses a number it has seen, so every build gets the next one.
Set-Content -LiteralPath $gradle -Value ($text -replace 'versionCode \d+', "versionCode $VersionCode") -NoNewline

Push-Location $Project
try {
    ./gradlew bundleRelease
    if ($LASTEXITCODE) { throw "The Android build failed (exit $LASTEXITCODE)." }
}
finally { Pop-Location }

if (-not $env:ANDROID_KEYSTORE) { Write-Output 'No Android upload key: the bundle is not signed.'; return }
if (-not ($env:ANDROID_KEYSTORE_PASSWORD -and $env:ANDROID_KEY_ALIAS)) { throw 'Signing also needs ANDROID_KEYSTORE_PASSWORD and ANDROID_KEY_ALIAS.' }
$keystore = New-TemporaryFile
try {
    [IO.File]::WriteAllBytes($keystore.FullName, [Convert]::FromBase64String($env:ANDROID_KEYSTORE))
    # The password is read from the environment so it never appears in a command line.
    jarsigner -keystore $keystore.FullName -storepass:env ANDROID_KEYSTORE_PASSWORD -keypass:env ANDROID_KEYSTORE_PASSWORD (Join-Path $Project 'app/build/outputs/bundle/release/app-release.aab') $env:ANDROID_KEY_ALIAS
    if ($LASTEXITCODE) { throw "Signing the bundle failed (exit $LASTEXITCODE)." }
}
finally { Remove-Item -LiteralPath $keystore.FullName }
Write-Output 'The Android bundle is signed.'
