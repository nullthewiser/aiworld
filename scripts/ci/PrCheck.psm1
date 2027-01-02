# Deterministic pull request rules. Pure functions, so they are tested with Pester.
Set-StrictMode -Version Latest

$script:Sections = 'Description', 'Blast radius', 'Testing and proof', 'Formatting and quality', 'AI use', 'Review findings'
$script:TitlePattern = '^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert|security)(\([a-z0-9-]+\))?!?: \S.{7,}$'
$script:Generated = '(^|/)(package-lock\.json|openapi\.json)$|(^|/)protos/|\.lock$'
$script:Code = '\.(ts|vue|cs|js|mjs|ps1|psm1|lua|sh)$'
$script:Test = '(^|/)(test|tests|e2e)/|\.(test|spec|Tests)\.'
$script:Areas = [ordered]@{
    'web'      = '^apps/(web|desktop|xbox)/'
    'backend'  = '^(apps/(backend|server|bridge)|packages|adapters)/'
    'services' = '^services/'
    'infra'    = '^(infra|deploy|docker)/|(^|/)Dockerfile$'
    'pipeline' = '^(\.github|scripts)/'
    'docs'     = '^docs/|\.md$'
}

function Test-Branch {
    <#
    .SYNOPSIS
    Gitflow rules: which branch may open a pull request into which.
    #>
    [OutputType([string[]])]
    param([string] $Head, [string] $Base)
    if (-not $Head -or -not $Base) { return }
    if ($Head -like 'ai/*') { return 'Branches under ai/ are for local verification. Promote with scripts/promote.ps1 and open the pull request from feature/.' }
    $allowed = switch ($Base) {
        'develop' { '^(feature|fix|docs|chore|release|hotfix|dependabot)/|^main$' }
        'main' { '^(release|hotfix)/' }
        default { '.' }
    }
    if ($Head -cnotmatch $allowed) { "Gitflow: '$Head' cannot merge into '$Base'. Features go to develop; only release/ and hotfix/ go to main." }
}

function Get-AffectedArea {
    <#
    .SYNOPSIS
    Areas of the repository touched by the given paths.
    #>
    [OutputType([string[]])]
    param([string[]] $Path)
    foreach ($area in $script:Areas.Keys) {
        if ($Path | Where-Object { $_ -match $script:Areas[$area] }) { $area }
    }
}

function Get-SectionText {
    <#
    .SYNOPSIS
    A section's own content: comments and headings removed.
    #>
    param([string] $Body, [string] $Name)
    $clean = [regex]::Replace($Body, '(?s)<!--.*?-->', '')
    $match = [regex]::Match($clean, "(?ms)^## $([regex]::Escape($Name))\s*?`$(.*?)(?=^## |\z)")
    if ($match.Success) { $match.Groups[1].Value.Trim() } else { '' }
}

function Test-PullRequest {
    <#
    .SYNOPSIS
    Returns one line per broken rule; nothing when the pull request is acceptable.
    #>
    [OutputType([string[]])]
    param(
        [string] $Title,
        [string] $Body,
        # Objects with Path and Changed (added plus deleted lines).
        [object[]] $Files,
        [string[]] $CommitMessages = @(),
        [switch] $Bot,
        [string] $Head,
        [string] $Base,
        [int] $MaxLines = 20000
    )
    if ($Title -cnotmatch $script:TitlePattern) { 'Title must be a conventional commit, e.g. "fix(web): keep focus after saving".' }
    Test-Branch -Head $Head -Base $Base
    if ($Bot) { return }
    # Promotion and back-merge pull requests carry already reviewed commits.
    if ($Head -match '^(release|hotfix)/|^main$') { return }
    $Body = [string] $Body

    foreach ($section in $script:Sections) {
        $text = Get-SectionText -Body $Body -Name $section
        if (($text -replace '(?m)^\s*[-|].*$|^\s*(Tool|Model):\s*$|\s', '').Length -eq 0 -and $text -notmatch '(?m)^\s*- \[[xX]\]|^\|(?!\s*-)(?!\s*Finding).*\S') {
            "Section '$section' is missing or empty."
        }
    }

    foreach ($section in 'Testing and proof', 'Formatting and quality', 'Blast radius') {
        if ((Get-SectionText -Body $Body -Name $section) -match '(?m)^\s*- \[ \]') { "Section '$section' has unchecked items." }
    }

    $paths = @($Files | ForEach-Object Path)
    $radius = Get-SectionText -Body $Body -Name 'Blast radius'
    foreach ($area in Get-AffectedArea -Path $paths) {
        if ($radius -notmatch "(?i)\b$area\b") { "Blast radius must discuss the '$area' area, which this change touches." }
    }

    $ai = Get-SectionText -Body $Body -Name 'AI use'
    $none = $ai -match '(?m)^- \[[xX]\] No AI'
    $used = $ai -match '(?m)^- \[[xX]\] AI assisted'
    if ($none -eq $used) { 'AI use: tick exactly one of "No AI" or "AI assisted".' }
    if ($used) {
        if ($ai -notmatch '(?m)^Tool:[ \t]*\S' -or $ai -notmatch '(?m)^Model:[ \t]*\S') { 'AI use: name the tool and the model.' }
        if (-not ($CommitMessages | Where-Object { $_ -match '(?m)^Assisted-by: \S' })) { 'AI assisted work needs an "Assisted-by: <tool> (<model>)" trailer on a commit.' }
    }

    $findings = Get-SectionText -Body $Body -Name 'Review findings'
    if ($findings -match '(?im)^\|.*\|\s*open\s*\|\s*$') { 'Review findings: every finding must be fixed or explained, none left open.' }

    $changed = @($Files | Where-Object { $_.Path -notmatch $script:Generated })
    $total = ($changed | Measure-Object -Property Changed -Sum).Sum
    if ($total -gt $MaxLines) { "The change is $total lines; split it (limit $MaxLines)." }

    $source = @($changed | Where-Object { $_.Path -match $script:Code -and $_.Path -notmatch $script:Test })
    $tests = @($changed | Where-Object { $_.Path -match $script:Test })
    if ($source.Count -gt 0 -and $tests.Count -eq 0) { 'Code changed but no test changed.' }
}

Export-ModuleMember -Function Test-PullRequest, Test-Branch, Get-AffectedArea
