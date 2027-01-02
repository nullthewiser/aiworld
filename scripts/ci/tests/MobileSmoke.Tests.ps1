BeforeAll {
    $script:smoke = (Resolve-Path "$PSScriptRoot/../mobile-smoke.ps1").Path
    # What the stand-in tools were asked, shared with the tests.
    $script:seen = @{ calls = @(); fail = ''; devices = '' }
    function global:adb { $seen.calls += "adb $args"; $global:LASTEXITCODE = [int]($seen.fail -eq 'adb') }
    function global:xcrun {
        $seen.calls += "xcrun $args"
        $global:LASTEXITCODE = [int]($seen.fail -and "$args" -like "*$($seen.fail)*")
        if ("$args" -like '*list devices*') { $seen.devices }
    }
    function global:Invoke-FakeMaestro { $seen.calls += "maestro $args"; $global:LASTEXITCODE = [int]($seen.fail -eq 'maestro') }
    function global:chmod { $seen.calls += "chmod $args" }
}
AfterAll { Remove-Item Function:\adb, Function:\xcrun, Function:\Invoke-FakeMaestro, Function:\chmod }

Describe 'mobile-smoke.ps1' {
    BeforeEach {
        $seen.calls = @()
        $seen.fail = ''
        $seen.devices = '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-27-0":[{"name":"iPad","udid":"tablet"},{"name":"iPhone 18","udid":"phone"}]}}'
        Push-Location TestDrive:\
    }
    AfterEach { Pop-Location }

    It 'installs on the Android emulator and runs the flow' {
        & $smoke -Platform android -App app.apk -Maestro Invoke-FakeMaestro
        $seen.calls[0] | Should -Be 'adb install -r app.apk'
        $seen.calls[1] | Should -BeLike 'maestro test apps/web/maestro/smoke.yaml*reports/mobile/android.xml*'
    }
    It 'starts an iPhone simulator, installs and runs the flow' {
        & $smoke -Platform ios -App App.app -Maestro Invoke-FakeMaestro
        $seen.calls | Should -Contain 'xcrun simctl bootstatus phone -b'
        $seen.calls | Should -Contain 'xcrun simctl install phone App.app'
    }
    It 'fails when there is no iPhone to use' {
        $seen.devices = '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-27-0":[{"name":"iPad","udid":"tablet"}]}}'
        { & $smoke -Platform ios -App App.app -Maestro Invoke-FakeMaestro } | Should -Throw '*No iPhone*'
    }
    It 'fails when <step> fails' -ForEach @(
        @{ step = 'adb'; platform = 'android'; message = '*Installing*' }
        @{ step = 'bootstatus'; platform = 'ios'; message = '*simulator*' }
        @{ step = 'install'; platform = 'ios'; message = '*Installing*' }
        @{ step = 'maestro'; platform = 'android'; message = '*app check*' }
    ) {
        $seen.fail = $step
        { & $smoke -Platform $platform -App app -Maestro Invoke-FakeMaestro } | Should -Throw $message
    }
    It 'refuses a download that does not match its checksum' {
        Mock Invoke-WebRequest { Set-Content -LiteralPath $OutFile 'not maestro' }
        { & $smoke -Platform android -App app.apk } | Should -Throw '*checksum*'
        $seen.calls | Should -BeNullOrEmpty
    }
}
