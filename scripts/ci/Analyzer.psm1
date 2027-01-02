# PSScriptAnalyzer sometimes crashes while its rules look up commands in parallel, with one of the messages below.
# A crash says nothing about the scripts, so only those are tried again. What it finds is always returned, and a
# crash that keeps happening still fails.
$script:Crashes = 'Object reference not set to an instance of an object', 'more than one dynamic module in each dynamic assembly'

function Find-ScriptProblem {
    <#
    .SYNOPSIS
    Analyzes every script under a folder and returns the problems found.
    #>
    [CmdletBinding()]
    param([Parameter(Mandatory)][string] $Path, [int] $Attempts = 3)
    for ($attempt = 1; ; $attempt++) {
        try { return Invoke-ScriptAnalyzer -Path $Path -Recurse -ErrorAction Stop }
        catch {
            $problem = "$_"
            if ($attempt -ge $Attempts -or -not ($script:Crashes | Where-Object { $problem -like "*$_*" })) { throw }
            Write-Output "::warning::PSScriptAnalyzer crashed, trying again ($attempt of $Attempts)." | Out-Host
        }
    }
}
Export-ModuleMember -Function Find-ScriptProblem
