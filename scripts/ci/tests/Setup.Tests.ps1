BeforeAll {
    Import-Module "$PSScriptRoot/../../setup.psm1" -Force
    $script:versions = { param($name) @{ git = 'git version 2.44.0'; node = 'v22.1.0' }[$name] }
}

Describe 'Get-ToolStatus' {
    It 'marks old and missing tools as not ready' {
        $s = Get-ToolStatus -Version $script:versions
        ($s | Where-Object Name -EQ 'git').Ready | Should -BeTrue
        ($s | Where-Object Name -EQ 'Node.js').Ready | Should -BeFalse
        ($s | Where-Object Name -EQ 'Docker').Ready | Should -BeFalse
        $s.Name | Should -Not -Contain 'Ollama'
    }
    It 'includes the local model runner on request' { (Get-ToolStatus -Version $script:versions -IncludeAi).Name | Should -Contain 'Ollama' }
}

Describe 'Install-Missing' {
    BeforeAll { $script:missing = @(Get-ToolStatus -Version $script:versions | Where-Object Name -EQ 'Docker') }
    It 'uses winget on Windows' {
        $ran = [System.Collections.Generic.List[string]]::new()
        Install-Missing -Status $script:missing -Platform Windows -Run { param($c) $ran.Add($c -join ' ') } | Should -BeNullOrEmpty
        $ran[0] | Should -Match '^winget install --exact --id Docker.DockerDesktop'
    }
    It 'uses Homebrew on macOS' { (Get-InstallCommand -Tool $script:missing[0] -Platform MacOS) -join ' ' | Should -Be 'brew install docker' }
    It 'asks a person on Linux' { Install-Missing -Status $script:missing -Platform Linux -Run { throw 'no' } | Should -Match 'by hand' }
    It 'runs nothing with WhatIf' { Install-Missing -Status $script:missing -Platform Windows -Run { throw 'no' } -WhatIf | Should -BeNullOrEmpty }
}
