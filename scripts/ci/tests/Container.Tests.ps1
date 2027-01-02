BeforeAll {
    Import-Module "$PSScriptRoot/../Container.psm1" -Force
}

Describe 'Invoke-Container' {
    BeforeEach {
        Mock -ModuleName Container docker { $script:seen = $args }
        $script:before = $env:DOCKER_RUN_ARGS
    }
    AfterEach { $env:DOCKER_RUN_ARGS = $script:before }

    It 'mounts the current folder and adds the machine options' {
        $env:DOCKER_RUN_ARGS = '--network host'
        Invoke-Container -Image tool:1 -Command 'check', '.' -Option '-v', 'cache:/c'
        Should -Invoke -ModuleName Container docker -ParameterFilter {
            ($args -join ' ') -eq "run --rm -v ${PWD}:/src -w /src -v cache:/c --network host tool:1 check ."
        }
    }

    It 'adds nothing when there are no options' {
        $env:DOCKER_RUN_ARGS = ''
        Invoke-Container -Image tool:1 -Command 'check'
        Should -Invoke -ModuleName Container docker -ParameterFilter { ($args -join ' ') -eq "run --rm -v ${PWD}:/src -w /src tool:1 check" }
    }
}

Describe 'Build-TestImage' {
    BeforeEach {
        Mock -ModuleName Container docker { }
        $script:before = $env:DOCKER_BUILD_ARGS
    }
    AfterEach { $env:DOCKER_BUILD_ARGS = $script:before }

    It 'builds from docker/ with the machine options' {
        $env:DOCKER_BUILD_ARGS = '--network host'
        Build-TestImage -Tag t -Dockerfile docker/x.Dockerfile
        Should -Invoke -ModuleName Container docker -ParameterFilter {
            ($args -join ' ') -eq 'build --quiet --network host --tag t --file docker/x.Dockerfile docker'
        }
    }
}

Describe 'Get-DockerEngine' {
    BeforeAll {
        # Start-Service exists only on Windows; a stand-in lets the default start be checked everywhere.
        if (-not (Get-Command Start-Service -ErrorAction Ignore)) { function global:Start-Service { [CmdletBinding()] param([string] $Name) Write-Verbose $Name } }
    }
    BeforeEach {
        # Shared with the mock and the start action, which run in the module's scope.
        $script:engine = @{ os = 'windows'; starts = 0 }
        Mock -ModuleName Container docker { $engine.os }
    }

    It 'leaves a running engine alone' {
        Get-DockerEngine -Start { $engine.starts++ } | Should -Be 'windows'
        $engine.starts | Should -Be 0
    }
    It 'starts a stopped engine once and asks again' {
        $engine.os = $null
        Get-DockerEngine -Start { $engine.starts++; $engine.os = 'windows' } | Should -Be 'windows'
        $engine.starts | Should -Be 1
    }
    It 'starts the docker service by default' {
        $engine.os = $null
        Mock -ModuleName Container Start-Service { $engine.os = 'windows' }
        Get-DockerEngine | Should -Be 'windows'
        Should -Invoke -ModuleName Container Start-Service -Times 1 -Exactly -ParameterFilter { $Name -eq 'docker' }
    }
    It 'reports nothing when the engine still does not answer' {
        $engine.os = $null
        Get-DockerEngine -Start { $engine.starts++ } | Should -BeNullOrEmpty
        $engine.starts | Should -Be 1
    }
}
