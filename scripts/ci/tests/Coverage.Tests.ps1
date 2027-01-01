BeforeAll { Import-Module "$PSScriptRoot/../Coverage.psm1" -Force }

Describe 'Test-Coverage' {
    It 'fails when the report is missing' { Test-Coverage -Report (Join-Path $TestDrive 'no.xml') | Should -Match 'not found' }
    It 'reports each metric below the minimum' {
        Set-Content (Join-Path $TestDrive 'c.xml') '<coverage line-rate="1" branch-rate="0.5"/>'
        Test-Coverage -Report (Join-Path $TestDrive 'c.xml') | Should -Be 'branch coverage 50% is below 100%.'
    }
    It 'passes at the minimum' {
        Set-Content (Join-Path $TestDrive 'c.xml') '<!DOCTYPE coverage SYSTEM "x.dtd"><coverage line-rate="1" branch-rate="1"/>'
        Test-Coverage -Report (Join-Path $TestDrive 'c.xml') | Should -BeNullOrEmpty
    }
}

Describe 'Get-UntestedProject' {
    It 'names projects with code and no tests' {
        foreach ($f in 'apps/a/src/x.ts', 'apps/b/src/x.ts', 'apps/b/test/x.test.ts') { New-Item -ItemType File -Force (Join-Path $TestDrive $f) | Out-Null }
        Get-UntestedProject -Root $TestDrive | Should -Be 'apps/a has no tests.'
    }
}
