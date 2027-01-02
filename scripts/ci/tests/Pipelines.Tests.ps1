# The quality checks run in groups on CI: a check left out of every group would never run there.
Describe 'the CI pipeline' {
    BeforeAll {
        $root = Resolve-Path "$PSScriptRoot/../../.."
        $script:ci = Get-Content -Raw "$root/.github/workflows/ci.yml"
        $script:quality = Get-Content -Raw "$root/scripts/quality.ps1"
    }
    It 'runs every quality check exactly once' {
        $known = [regex]::Matches($script:quality, '(?m)^    (\w+)\s+= \{') | ForEach-Object { $_.Groups[1].Value }
        $run = [regex]::Matches($script:ci, 'checks: ([a-z ]+?) \}') | ForEach-Object { $_.Groups[1].Value -split ' ' }
        $known.Count | Should -BeGreaterThan 10
        ($run | Sort-Object) | Should -Be ($known | Sort-Object)
    }
    It 'builds a tag whose version package.json already has' {
        $release = Get-Content -Raw "$root/.github/workflows/release.yml"
        $release | Should -BeLike '*npm version *--allow-same-version*'
    }
    It 'checks a feature branch on its pull request only, and release branches on push' {
        $push = [regex]::Match($script:ci, '(?m)^  push: .*$').Value
        $push | Should -Not -Match 'feature/'
        $push | Should -Match 'release/\*\*'
    }
}
