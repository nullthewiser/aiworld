#requires -Version 7
<#
.SYNOPSIS
Gives a freshly generated Android or iOS project our icon, splash screen and version, which Capacitor otherwise
fills with placeholders. Run in apps/web after "npx cap add".
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('android', 'ios')][string] $Platform,
    [string] $Package = 'package.json',
    [string] $Icon = '../desktop/build/icon.png',
    [int] $BuildNumber = [int]($env:GITHUB_RUN_NUMBER ?? 1)
)
$ErrorActionPreference = 'Stop'

$version = (Get-Content -LiteralPath $Package -Raw | ConvertFrom-Json).version
$file = $Platform -eq 'android' ? 'android/app/build.gradle' : 'ios/App/App.xcodeproj/project.pbxproj'
$changes = $Platform -eq 'android' ? @{ 'versionName "[^"]*"' = "versionName `"$version`"" } : @{
    'MARKETING_VERSION = [^;]*;' = "MARKETING_VERSION = $version;"
    'CURRENT_PROJECT_VERSION = [^;]*;' = "CURRENT_PROJECT_VERSION = $BuildNumber;"
}
$text = Get-Content -LiteralPath $file -Raw
foreach ($pattern in $changes.Keys) {
    if ($text -notmatch $pattern) { throw "Nothing like '$pattern' in $file." }
    $text = $text -replace $pattern, $changes[$pattern]
}
Set-Content -LiteralPath $file -Value $text -NoNewline

New-Item -ItemType Directory -Force assets | Out-Null
Copy-Item -LiteralPath $Icon -Destination assets/logo.png -Force
$colour = '#1d2b36'
npx --yes '@capacitor/assets@4.0.0' generate "--$Platform" --iconBackgroundColor $colour --iconBackgroundColorDark $colour --splashBackgroundColor $colour --splashBackgroundColorDark $colour
if ($LASTEXITCODE) { throw "Making the $Platform icons failed (exit $LASTEXITCODE)." }
Write-Output "$Platform is version $version with our icon."
