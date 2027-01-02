BeforeAll {
    $root = Resolve-Path "$PSScriptRoot/../../.."
    $known = [regex]::Matches((Get-Content -Raw "$root/scripts/quality.ps1"), '(?m)^    (\w+) +=') | ForEach-Object { $_.Groups[1].Value }
    $run = [regex]::Matches((Get-Content -Raw "$root/.github/workflows/ci.yml"), 'group: \w+, checks: ([\w ]+)') |
        ForEach-Object { $_.Groups[1].Value.Trim() -split ' ' }
}

Describe 'the quality gate in CI' {
    It 'runs every check there is, so a new one cannot be left out' {
        $known | Should -Not -BeNullOrEmpty
        $run | Sort-Object | Should -Be ($known | Sort-Object)
    }
}
