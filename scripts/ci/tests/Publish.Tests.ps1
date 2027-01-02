BeforeAll {
    $script:tool = "$PSScriptRoot/../publish.ps1"
    # Stands in for the GitHub CLI so nothing is published.
    function gh { }
}

Describe 'publishing a release' {
    BeforeEach {
        # A table is shared with the mock, which runs in the scope of the script under test.
        $script:gh = @{ arguments = $null; exit = 0 }
        Mock gh { $gh.arguments = $args; $global:LASTEXITCODE = $gh.exit }
        $script:out = New-Item -ItemType Directory -Force "TestDrive:/out"
        $script:notes = New-Item -ItemType Directory -Force "TestDrive:/notes"
        Set-Content "$out/AIWorld-setup.exe" 'x'
        Set-Content "$notes/v0.2.0-beta.1.md" 'notes'
    }

    It 'publishes a beta as a pre-release with its written notes' {
        & $tool -Path $out -Tag v0.2.0-beta.1 -Repository o/r -Notes $notes
        $gh.arguments | Should -Contain '--prerelease'
        $gh.arguments | Should -Contain '--notes-file'
        $gh.arguments | Should -Contain (Get-Item "$out/AIWorld-setup.exe").FullName
        $gh.arguments | Should -Not -Contain '--latest'
    }
    It 'keeps the store package out of the release' {
        Set-Content "$out/AIWorld.appx" 'x'
        & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes
        $gh.arguments | Should -Not -Contain (Get-Item "$out/AIWorld.appx").FullName
    }
    It 'publishes a final version as latest, without notes when none are written' {
        & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes
        $gh.arguments | Should -Contain '--latest'
        $gh.arguments | Should -Not -Contain '--notes-file'
    }
    It 'publishes nothing on a dry run' {
        & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes -DryRun | Should -BeLike 'gh release create v1.0.0*'
        $gh.arguments | Should -BeNullOrEmpty
    }
    It 'refuses a tag that is not a version' {
        { & $tool -Path $out -Tag latest -Repository o/r -Notes $notes } | Should -Throw '*not a version tag*'
        $gh.arguments | Should -BeNullOrEmpty
    }
    It 'refuses to publish without a Windows installer' {
        Remove-Item "$out/AIWorld-setup.exe"
        Set-Content "$out/readme.md" 'x'
        { & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes } | Should -Throw '*no Windows installer*'
    }
    It 'fails when gh fails' {
        $gh.exit = 1
        { & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes } | Should -Throw '*could not create the release*'
    }
}
