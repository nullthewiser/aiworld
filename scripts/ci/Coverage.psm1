# Coverage and test-presence rules, independent of the language that produced the report.
Set-StrictMode -Version Latest

function Test-Coverage {
    <#
    .SYNOPSIS
    Reads a Cobertura report; returns one line per metric below the minimum.
    #>
    [OutputType([string[]])]
    param([string] $Report, [ValidateRange(0, 100)] [double] $Minimum = 100)
    if (-not (Test-Path -LiteralPath $Report)) { return "Coverage report not found: $Report" }
    [xml] $xml = Get-Content -LiteralPath $Report -Raw
    foreach ($metric in 'line', 'branch') {
        $percent = [math]::Round(100 * [double]::Parse($xml.DocumentElement.GetAttribute("$metric-rate"), [cultureinfo]::InvariantCulture), 2)
        if ($percent -lt $Minimum) { "$metric coverage $percent% is below $Minimum%." }
    }
}

function Get-UntestedProject {
    <#
    .SYNOPSIS
    Projects under the given folders that have source code but no tests at all.
    #>
    [OutputType([string[]])]
    param([string] $Root, [string[]] $Folder = @('apps', 'packages', 'services', 'adapters'))
    foreach ($group in $Folder) {
        $path = Join-Path $Root $group
        if (-not (Test-Path -LiteralPath $path)) { continue }
        foreach ($project in Get-ChildItem -LiteralPath $path -Directory) {
            $files = @(Get-ChildItem -LiteralPath $project.FullName -Recurse -File |
                    Where-Object { $_.FullName -notmatch '[\\/](node_modules|dist|bin|obj|android|ios)[\\/]' })
            $code = @($files | Where-Object { $_.Extension -in '.ts', '.vue', '.cs', '.js', '.lua' })
            $tests = @($code | Where-Object { $_.FullName -match '[\\/](test|tests|e2e)[\\/]|\.(test|spec)\.|Tests?\.cs$' })
            if ($code.Count -gt 0 -and $tests.Count -eq 0) { "$group/$($project.Name) has no tests." }
        }
    }
}

Export-ModuleMember -Function Test-Coverage, Get-UntestedProject
