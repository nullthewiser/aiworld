BeforeAll {
    $script:signing = "$PSScriptRoot/../signing.ps1"
    $script:android = "$PSScriptRoot/../android-release.ps1"
    $script:ios = "$PSScriptRoot/../ios-release.ps1"
    # Stand-ins for the tools, so nothing is built or signed here.
    function jarsigner { }
    function xcodebuild { }
    $script:variables = 'WINDOWS_CERTIFICATE', 'WINDOWS_CERTIFICATE_PASSWORD', 'APPLE_CERTIFICATE', 'APPLE_CERTIFICATE_PASSWORD',
    'APPLE_ID', 'APPLE_APP_PASSWORD', 'APPLE_TEAM_ID', 'ANDROID_KEYSTORE', 'ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS',
    'APPSTORE_KEY', 'APPSTORE_KEY_ID', 'APPSTORE_ISSUER_ID', 'AZURE_TENANT_ID', 'AZURE_CLIENT_ID', 'AZURE_CLIENT_SECRET',
    'AZURE_SIGNING_ENDPOINT', 'AZURE_SIGNING_ACCOUNT', 'AZURE_SIGNING_PROFILE', 'AZURE_SIGNING_PUBLISHER'
    function script:Clear-Secret { foreach ($name in $variables) { [Environment]::SetEnvironmentVariable($name, $null) } }
}

Describe 'desktop signing' {
    BeforeEach {
        Clear-Secret
        $script:out = 'TestDrive:/env'
        Set-Content $out ''
    }
    AfterAll { Clear-Secret }

    It 'leaves the build unsigned when there are no secrets' {
        & $signing -Platform windows -Out $out | Should -BeLike '*not signed*'
        (Get-Content $out -Raw).Trim() | Should -BeNullOrEmpty
    }
    It 'passes a certificate on under the builder names, on one line' {
        $env:WINDOWS_CERTIFICATE = "abc`ndef"
        $env:WINDOWS_CERTIFICATE_PASSWORD = 'pw'
        & $signing -Platform windows -Out $out | Should -BeLike '*will be signed*'
        Get-Content $out | Should -Contain 'WIN_CSC_LINK=abcdef'
        Get-Content $out | Should -Contain 'WIN_CSC_KEY_PASSWORD=pw'
    }
    It 'refuses half a set, naming what is missing' {
        $env:APPLE_CERTIFICATE = 'abc'
        { & $signing -Platform macos -Out $out } | Should -Throw '*APPLE_APP_PASSWORD*'
    }
    It 'sets up cloud signing in the package file for Windows' {
        $env:AZURE_TENANT_ID = 't'; $env:AZURE_CLIENT_ID = 'c'; $env:AZURE_CLIENT_SECRET = 's'
        $env:AZURE_SIGNING_ENDPOINT = 'https://e'; $env:AZURE_SIGNING_ACCOUNT = 'a'; $env:AZURE_SIGNING_PROFILE = 'p'; $env:AZURE_SIGNING_PUBLISHER = 'Me'
        Set-Content 'TestDrive:/package.json' '{"build":{"appId":"x"}}'
        & $signing -Platform windows -Out $out -Package 'TestDrive:/package.json' | Should -BeLike '*cloud*'
        $build = (Get-Content 'TestDrive:/package.json' -Raw | ConvertFrom-Json).build
        $build.win.azureSignOptions.codeSigningAccountName | Should -Be 'a'
        $build.win.azureSignOptions.publisherName | Should -Be 'Me'
        $build.appId | Should -Be 'x'
        Get-Content $out | Should -Contain 'AZURE_CLIENT_SECRET=s'
    }
    It 'refuses half of the cloud signing settings' {
        $env:AZURE_SIGNING_ACCOUNT = 'a'
        { & $signing -Platform windows -Out $out } | Should -Throw '*AZURE_TENANT_ID*'
    }
    It 'has nothing to sign on Linux' {
        & $signing -Platform linux -Out $out | Should -BeLike '*not signed*'
    }
}

Describe 'Android store bundle' {
    BeforeEach {
        Clear-Secret
        $script:project = (New-Item -ItemType Directory -Force 'TestDrive:/android/app').Parent.FullName
        Set-Content "$project/app/build.gradle" 'versionCode 1'
        Set-Content "$project/gradlew" "#!/bin/sh`nexit 0"
        if (-not $IsWindows) { chmod +x "$project/gradlew" }
        $script:signed = @{ arguments = $null }
        Mock jarsigner { $signed.arguments = $args; $global:LASTEXITCODE = 0 }
    }
    AfterAll { Clear-Secret }

    It 'numbers the build and leaves it unsigned without a key' -Skip:$IsWindows {
        & $android -Project $project -VersionCode 42 | Should -BeLike '*not signed*'
        Get-Content "$project/app/build.gradle" | Should -Be 'versionCode 42'
        $signed.arguments | Should -BeNullOrEmpty
    }
    It 'signs with the key, keeping the password off the command line' -Skip:$IsWindows {
        $env:ANDROID_KEYSTORE = [Convert]::ToBase64String([byte[]](1, 2, 3))
        $env:ANDROID_KEYSTORE_PASSWORD = 'very-secret'
        $env:ANDROID_KEY_ALIAS = 'upload'
        & $android -Project $project -VersionCode 2 | Should -BeLike '*is signed*'
        $signed.arguments | Should -Contain 'upload'
        $signed.arguments | Should -Not -Contain 'very-secret'
    }
    It 'refuses a key without its password' -Skip:$IsWindows {
        $env:ANDROID_KEYSTORE = 'AQID'
        { & $android -Project $project -VersionCode 2 } | Should -Throw '*ANDROID_KEY_ALIAS*'
    }
    It 'fails on a project without a version number' {
        Set-Content "$project/app/build.gradle" 'nothing'
        { & $android -Project $project } | Should -Throw '*No versionCode*'
    }
}

Describe 'iOS upload' {
    BeforeEach {
        Clear-Secret
        $script:xcode = @{ calls = [System.Collections.Generic.List[string]]::new(); exit = 0 }
        Mock xcodebuild { $xcode.calls.Add($args -join ' '); $global:LASTEXITCODE = $xcode.exit }
    }
    AfterAll { Clear-Secret }

    It 'does nothing without a key' {
        & $ios | Should -BeLike '*nothing is uploaded*'
        $xcode.calls.Count | Should -Be 0
    }
    It 'names the secret that is missing' {
        $env:APPSTORE_KEY = 'k'
        { & $ios } | Should -Throw '*APPSTORE_KEY_ID*'
    }
    It 'archives, then uploads' {
        $env:APPSTORE_KEY = 'k'; $env:APPSTORE_KEY_ID = 'id'; $env:APPSTORE_ISSUER_ID = 'issuer'; $env:APPLE_TEAM_ID = 'team'
        & $ios -BuildNumber 7 | Should -BeLike 'Uploaded*'
        $xcode.calls[0] | Should -BeLike '*CURRENT_PROJECT_VERSION=7*archive'
        $xcode.calls[1] | Should -BeLike '-exportArchive*'
    }
    It 'fails when the archive fails' {
        $env:APPSTORE_KEY = 'k'; $env:APPSTORE_KEY_ID = 'id'; $env:APPSTORE_ISSUER_ID = 'issuer'; $env:APPLE_TEAM_ID = 'team'
        $xcode.exit = 1
        { & $ios } | Should -Throw '*archive failed*'
    }
}
