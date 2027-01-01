# Runs a tool from its container image against the current folder, the same on every machine and runner.
Set-StrictMode -Version Latest

function Invoke-Container {
    <#
    .SYNOPSIS
    docker run with the current folder at /src. Set DOCKER_RUN_ARGS to add proxy or CA options on restricted networks.
    #>
    param([string] $Image, [string[]] $Command, [string[]] $Option = @())
    $extra = @($env:DOCKER_RUN_ARGS -split ' ' | Where-Object { $_ })
    docker run --rm -v "${PWD}:/src" -w /src @Option @extra $Image @Command
}

function Build-TestImage {
    <#
    .SYNOPSIS
    Builds a tool image from docker/. DOCKER_BUILD_ARGS carries proxy or CA options, like DOCKER_RUN_ARGS.
    #>
    param([string] $Tag, [string] $Dockerfile)
    $extra = @($env:DOCKER_BUILD_ARGS -split ' ' | Where-Object { $_ })
    docker build --quiet @extra --tag $Tag --file $Dockerfile docker
}

Export-ModuleMember -Function Invoke-Container, Build-TestImage
