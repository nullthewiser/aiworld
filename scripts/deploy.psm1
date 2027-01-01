# What each deployment target runs. The targets themselves are data in infra/targets.json.
function Get-DeployTarget {
    <#
    .SYNOPSIS
    Every target, or the named one.
    #>
    [CmdletBinding()]
    param([string] $Path = "$PSScriptRoot/../infra/targets.json", [string] $Name)
    $all = Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json -AsHashtable
    if (-not $Name) { return $all }
    if (-not $all.ContainsKey($Name)) { throw "Unknown target '$Name'. Known: $(($all.Keys | Sort-Object) -join ', ')" }
    $all[$Name]
}

function Get-DeployCommand {
    <#
    .SYNOPSIS
    The commands that deploy a target, in order. Without -Apply they only show what would change.
    #>
    [CmdletBinding()]
    [OutputType([System.Array])]
    param([Parameter(Mandatory)] [hashtable] $Target, [switch] $Apply, [string[]] $Extra = @())
    switch ($Target.kind) {
        'script' { , (@($Target.run) + $Extra) }
        'helm' {
            $preview = $Apply ? @() : @('--dry-run')
            , (@('helm', 'upgrade', '--install', 'aiworld', $Target.chart, '--namespace', 'aiworld', '--create-namespace') + $preview + $Extra)
        }
        'terraform' {
            , @('tofu', "-chdir=$($Target.folder)", 'init')
            , (@('tofu', "-chdir=$($Target.folder)", ($Apply ? 'apply' : 'plan')) + $Extra)
        }
        default { throw "Unknown kind '$($Target.kind)'." }
    }
}

Export-ModuleMember -Function Get-DeployTarget, Get-DeployCommand
