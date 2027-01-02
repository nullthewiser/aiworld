BeforeAll {
    $root = Resolve-Path "$PSScriptRoot/../../.."
    $script:known = [regex]::Matches((Get-Content -Raw "$root/scripts/quality.ps1"), '(?m)^    (\w+) +=') | ForEach-Object { $_.Groups[1].Value }
    $script:run = [regex]::Matches((Get-Content -Raw "$root/.github/workflows/ci.yml"), 'group: \w+, checks: ([\w ]+)') |
        ForEach-Object { $_.Groups[1].Value.Trim() -split ' ' }
}

Describe 'the quality gate in CI' {
    It 'runs every check there is, so a new one cannot be left out' {
        $script:known | Should -Not -BeNullOrEmpty
        $script:run | Sort-Object | Should -Be ($script:known | Sort-Object)
    }
}
