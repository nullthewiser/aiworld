BeforeAll {
    Import-Module PSScriptAnalyzer
    Import-Module "$PSScriptRoot/../Analyzer.psm1" -Force
}

Describe 'running the script analyzer' {
    BeforeEach {
        $script:tool = @{ calls = 0; crashes = 0; error = 'Object reference not set to an instance of an object.' }
        Mock -ModuleName Analyzer Invoke-ScriptAnalyzer {
            $tool.calls++
            if ($tool.calls -le $tool.crashes) { throw $tool.error }
            'a finding'
        }
    }

    It 'passes on what the analyzer finds' {
        Find-ScriptProblem -Path scripts | Should -Be 'a finding'
        $tool.calls | Should -Be 1
    }
    It 'tries again after the known crash, and still reports the findings' {
        $tool.crashes = 2
        Find-ScriptProblem -Path scripts | Should -Be 'a finding'
        $tool.calls | Should -Be 3
    }
    It 'fails when the crash keeps happening' {
        $tool.crashes = 9
        { Find-ScriptProblem -Path scripts } | Should -Throw '*Object reference*'
        $tool.calls | Should -Be 3
    }
    It 'tries again after the other known crash' {
        $tool.crashes = 1
        $tool.error = 'You cannot have more than one dynamic module in each dynamic assembly in this version of the runtime.'
        Find-ScriptProblem -Path scripts | Should -Be 'a finding'
        $tool.calls | Should -Be 2
    }
    It 'does not try again after any other failure' {
        $tool.crashes = 9
        $tool.error = 'no such path'
        { Find-ScriptProblem -Path scripts } | Should -Throw '*no such path*'
        $tool.calls | Should -Be 1
    }
}
