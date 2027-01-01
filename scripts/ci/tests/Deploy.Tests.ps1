BeforeAll { Import-Module "$PSScriptRoot/../../deploy.psm1" -Force }

Describe 'deployment targets' {
    It 'lists them all, and each points at something that exists' {
        $all = Get-DeployTarget
        $all.Keys | Should -Contain 'local'
        foreach ($target in $all.Values) {
            $where = $target.folder ?? $target.chart ?? $target.run[1]
            Test-Path "$PSScriptRoot/../../../$where" | Should -BeTrue -Because $where
        }
    }
    It 'names the known ones when asked for another' {
        { Get-DeployTarget -Name 'moon' } | Should -Throw '*Known: aws,*'
    }
    It 'only shows the plan for a cloud target until told to apply' {
        $aws = Get-DeployTarget -Name 'aws'
        $plan = @(Get-DeployCommand -Target $aws)
        $plan[0] -join ' ' | Should -Be 'tofu -chdir=infra/aws init'
        $plan[1] -join ' ' | Should -Be 'tofu -chdir=infra/aws plan'
        @(Get-DeployCommand -Target $aws -Apply -Extra '-var-file=a')[1] -join ' ' | Should -Be 'tofu -chdir=infra/aws apply -var-file=a'
    }
    It 'installs the chart, as a dry run first' {
        $chart = Get-DeployTarget -Name 'kubernetes'
        @(Get-DeployCommand -Target $chart)[0] | Should -Contain '--dry-run'
        @(Get-DeployCommand -Target $chart -Apply)[0] | Should -Not -Contain '--dry-run'
    }
    It 'runs the local stack script' {
        @(Get-DeployCommand -Target (Get-DeployTarget -Name 'local') -Extra '--lan')[0] -join ' ' | Should -Be 'node scripts/stack.mjs --lan'
    }
    It 'refuses a kind it does not know' {
        { Get-DeployCommand -Target @{ kind = 'magic' } } | Should -Throw '*magic*'
    }
}
