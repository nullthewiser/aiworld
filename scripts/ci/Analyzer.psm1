# PSScriptAnalyzer sometimes crashes with "Object reference not set to an instance of an object" while its rules
# look up commands in parallel. The crash says nothing about the scripts, so only that one is tried again.
# What it finds is always returned, and a crash that keeps happening still fails.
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
            if ($attempt -ge $Attempts -or "$_" -notlike '*Object reference not set to an instance of an object*') { throw }
            Write-Output "::warning::PSScriptAnalyzer crashed, trying again ($attempt of $Attempts)." | Out-Host
        }
    }
}
Export-ModuleMember -Function Find-ScriptProblem
