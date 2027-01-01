BeforeAll {
    $script:tool = "$PSScriptRoot/../publish.ps1"
    # Stands in for the GitHub CLI so nothing is published.
    function gh { }
}

Describe 'publishing a release' {
    BeforeEach {
        $global:published = $null
        $global:ghExit = 0
        Mock gh { $global:published = $args; $global:LASTEXITCODE = $global:ghExit }
        $script:out = New-Item -ItemType Directory -Force "TestDrive:/out"
        $script:notes = New-Item -ItemType Directory -Force "TestDrive:/notes"
        Set-Content "$out/AIWorld-setup.exe" 'x'
        Set-Content "$notes/v0.2.0-beta.1.md" 'notes'
    }

    It 'publishes a beta as a pre-release with its written notes' {
        & $tool -Path $out -Tag v0.2.0-beta.1 -Repository o/r -Notes $notes
        $published | Should -Contain '--prerelease'
        $published | Should -Contain '--notes-file'
        $published | Should -Contain (Get-Item "$out/AIWorld-setup.exe").FullName
        $published | Should -Not -Contain '--latest'
    }
    It 'publishes a final version as latest, without notes when none are written' {
        & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes
        $published | Should -Contain '--latest'
        $published | Should -Not -Contain '--notes-file'
    }
    It 'publishes nothing on a dry run' {
        & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes -DryRun | Should -BeLike 'gh release create v1.0.0*'
        $published | Should -BeNullOrEmpty
    }
    It 'refuses a tag that is not a version' {
        { & $tool -Path $out -Tag latest -Repository o/r -Notes $notes } | Should -Throw '*not a version tag*'
        $published | Should -BeNullOrEmpty
    }
    It 'refuses to publish without a Windows installer' {
        Remove-Item "$out/AIWorld-setup.exe"
        Set-Content "$out/readme.md" 'x'
        { & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes } | Should -Throw '*no Windows installer*'
    }
    It 'fails when gh fails' {
        $global:ghExit = 1
        { & $tool -Path $out -Tag v1.0.0 -Repository o/r -Notes $notes } | Should -Throw '*could not create the release*'
    }
}
