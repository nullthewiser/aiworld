BeforeAll {
    $script:prepare = (Resolve-Path "$PSScriptRoot/../mobile-prepare.ps1").Path
    # Records what the icon tool was asked, in a table the mock and the tests share.
    $script:tool = @{ arguments = @(); exit = 0 }
    function global:npx { $global:LASTEXITCODE = $tool.exit; $tool.arguments = $args }
}
AfterAll { Remove-Item Function:\npx }

Describe 'mobile-prepare.ps1' {
    BeforeEach {
        $tool.exit = 0
        $tool.arguments = @()
        Push-Location TestDrive:\
        New-Item -ItemType Directory -Force android/app, ios/App/App.xcodeproj | Out-Null
        Set-Content package.json '{ "version": "0.1.0" }'
        Set-Content icon.png 'picture'
        Set-Content android/app/build.gradle "versionCode 1`nversionName `"1.0`""
        Set-Content ios/App/App.xcodeproj/project.pbxproj "CURRENT_PROJECT_VERSION = 1;`nMARKETING_VERSION = 1.0;"
    }
    AfterEach { Pop-Location }

    It 'gives Android our version and icon' {
        & $prepare -Platform android -Icon icon.png
        Get-Content android/app/build.gradle | Should -Be 'versionCode 1', 'versionName "0.1.0"'
        Get-Content assets/logo.png | Should -Be 'picture'
        $tool.arguments | Should -Contain '--android'
    }
    It 'gives iOS our version and a build number the store has not seen' {
        & $prepare -Platform ios -Icon icon.png -BuildNumber 42
        Get-Content ios/App/App.xcodeproj/project.pbxproj | Should -Be 'CURRENT_PROJECT_VERSION = 42;', 'MARKETING_VERSION = 0.1.0;'
        $tool.arguments | Should -Contain '--ios'
    }
    It 'fails when the project does not look as expected' {
        Set-Content android/app/build.gradle 'nothing here'
        { & $prepare -Platform android -Icon icon.png } | Should -Throw '*build.gradle*'
    }
    It 'fails when the icons cannot be made' {
        $tool.exit = 1
        { & $prepare -Platform android -Icon icon.png } | Should -Throw '*exit 1*'
    }
}
