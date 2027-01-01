BeforeAll { $script:tool = "$PSScriptRoot/../checksums.ps1" }

Describe 'release checksums' {
    BeforeEach {
        $script:root = Join-Path $TestDrive ([guid]::NewGuid())
        New-Item -ItemType Directory -Path "$root/nested" -Force | Out-Null
    }

    It 'lists every file by download name' {
        Set-Content -LiteralPath "$root/b.exe" -Value 'abc' -NoNewline
        Set-Content -LiteralPath "$root/nested/a.apk" -Value '' -NoNewline
        & $tool -Path $root
        $lines = Get-Content -LiteralPath "$root/SHA256SUMS"
        $lines | Should -HaveCount 2
        $lines[0] | Should -BeExactly 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  a.apk'
        $lines[1] | Should -BeExactly 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  b.exe'
    }

    It 'leaves an earlier list out of the new one' {
        Set-Content -LiteralPath "$root/b.exe" -Value 'abc' -NoNewline
        & $tool -Path $root
        & $tool -Path $root
        Get-Content -LiteralPath "$root/SHA256SUMS" | Should -HaveCount 1
    }

    It 'refuses an empty release' {
        { & $tool -Path $root } | Should -Throw 'No files*'
    }

    It 'refuses two files with one name' {
        Set-Content -LiteralPath "$root/a.txt" -Value '1'
        Set-Content -LiteralPath "$root/nested/a.txt" -Value '2'
        { & $tool -Path $root } | Should -Throw '*a.txt'
    }
}
