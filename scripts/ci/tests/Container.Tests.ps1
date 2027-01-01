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
