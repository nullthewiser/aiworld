# What a development machine needs, and how to install it. The side effects are passed in, so tests can replace them.
Set-StrictMode -Version Latest

$script:Tools = @(
    @{ Name = 'git'; Command = 'git'; Minimum = '2.30'; Windows = 'Git.Git'; MacOS = 'git' }
    @{ Name = 'Node.js'; Command = 'node'; Minimum = '24.0'; Windows = 'OpenJS.NodeJS.LTS'; MacOS = 'node@24' }
    @{ Name = 'Docker'; Command = 'docker'; Minimum = '26.0'; Windows = 'Docker.DockerDesktop'; MacOS = 'docker' }
    @{ Name = 'Ollama'; Command = 'ollama'; Minimum = '0.1'; Windows = 'Ollama.Ollama'; MacOS = 'ollama'; Optional = $true }
)

function Get-ToolStatus {
    <#
    .SYNOPSIS
    Reports whether each tool is present and new enough. Version returns a tool's --version text, or nothing.
    #>
    [OutputType([pscustomobject[]])]
    param([scriptblock] $Version, [switch] $IncludeAi)
    foreach ($tool in $script:Tools) {
        if ($tool['Optional'] -and -not $IncludeAi) { continue }
        $found = [regex]::Match([string] (& $Version $tool.Command), '\d+\.\d+(\.\d+)?').Value
        [pscustomobject]@{
            Name    = $tool.Name
            Found   = $found
            Minimum = $tool.Minimum
            Ready   = [bool] $found -and [version] $found -ge [version] $tool.Minimum
            Windows = $tool.Windows
            MacOS   = $tool.MacOS
        }
    }
}

function Get-InstallCommand {
    <#
    .SYNOPSIS
    The package manager command for one tool; nothing where it must be installed by hand.
    #>
    [OutputType([string], [object[]])]
    param([pscustomobject] $Tool, [ValidateSet('Windows', 'MacOS', 'Linux')] [string] $Platform)
    if ($Platform -eq 'Windows') { return 'winget', 'install', '--exact', '--id', $Tool.Windows, '--accept-package-agreements', '--accept-source-agreements' }
    if ($Platform -eq 'MacOS') { return 'brew', 'install', $Tool.MacOS }
}

function Install-Missing {
    <#
    .SYNOPSIS
    Installs what is missing. Returns one line per tool that still needs a person.
    #>
    [CmdletBinding(SupportsShouldProcess)]
    [OutputType([string])]
    param([object[]] $Status, [string] $Platform, [scriptblock] $Run)
    foreach ($tool in $Status | Where-Object { -not $_.Ready }) {
        $command = @(Get-InstallCommand -Tool $tool -Platform $Platform)
        if (-not $command) { "Install $($tool.Name) $($tool.Minimum) or newer by hand."; continue }
        if ($PSCmdlet.ShouldProcess($tool.Name, $command -join ' ')) { & $Run $command }
    }
}

Export-ModuleMember -Function Get-ToolStatus, Get-InstallCommand, Install-Missing
