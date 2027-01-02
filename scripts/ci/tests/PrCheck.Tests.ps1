BeforeAll {
    Import-Module "$PSScriptRoot/../PrCheck.psm1" -Force
    $script:good = @'
## Description
Keeps keyboard focus on the save button.
## Blast radius
- [x] web: settings screen only
## Testing and proof
- [x] `npm test` output attached
## Formatting and quality
- [x] `pwsh scripts/quality.ps1` passes
## AI use
- [ ] No AI
- [x] AI assisted
Tool: Claude Code
Model: some-model
## Review findings
| Finding | Resolution | Status |
| --- | --- | --- |
| none | pr-review found nothing | closed |
'@
    $script:files = @(
        [pscustomobject]@{ Path = 'apps/web/src/Settings.vue'; Changed = 4 },
        [pscustomobject]@{ Path = 'apps/web/e2e/settings.spec.ts'; Changed = 9 })
    function script:Check([hashtable] $with = @{}) {
        $p = @{ Title = 'fix(web): keep focus after saving'; Body = $script:good; Files = $script:files; CommitMessages = @("fix`n`nAssisted-by: Claude Code (some-model)") }
        foreach ($k in $with.Keys) { $p[$k] = $with[$k] }
        @(Test-PullRequest @p)
    }
}

Describe 'Test-PullRequest' {
    It 'accepts a complete pull request' { Check | Should -BeNullOrEmpty }
    It 'rejects a vague title' { Check @{ Title = 'updates' } | Should -Match 'conventional' }
    It 'rejects an empty body' { (Check @{ Body = '' }).Count | Should -BeGreaterThan 5 }
    It 'rejects unchecked items' { Check @{ Body = $script:good.Replace('- [x] `npm test`', "- [x] ``npm test```n- [ ] e2e") } | Should -Match 'unchecked' }
    It 'requires each touched area in the blast radius' {
        $more = $script:files + [pscustomobject]@{ Path = 'infra/stack/compose.yaml'; Changed = 1 }
        Check @{ Files = $more } | Should -Match "'infra'"
    }
    It 'requires a commit trailer for AI work' { Check @{ CommitMessages = @('fix') } | Should -Match 'Assisted-by' }
    It 'requires the tool and model for AI work' { Check @{ Body = $script:good.Replace('Model: some-model', 'Model:') } | Should -Match 'tool and the model' }
    It 'rejects open review findings' { Check @{ Body = $script:good.Replace('| closed |', '| open |') } | Should -Match 'none left open' }
    It 'rejects code without tests' { Check @{ Files = @($script:files[0]) } | Should -Match 'no test' }
    It 'rejects oversized changes but ignores lock files' {
        # The two files above are 13 lines, so 19987 more is exactly the limit.
        $full = $script:files + [pscustomobject]@{ Path = 'apps/web/src/x.ts'; Changed = 19987 }
        Check @{ Files = $full } | Should -BeNullOrEmpty
        $big = $script:files + [pscustomobject]@{ Path = 'apps/web/src/x.ts'; Changed = 19988 }
        Check @{ Files = $big } | Should -Match 'limit 20000'
        $lock = $script:files + [pscustomobject]@{ Path = 'package-lock.json'; Changed = 90000 }
        Check @{ Files = $lock } | Should -BeNullOrEmpty
    }
    It 'enforces gitflow directions' {
        Check @{ Head = 'feature/x'; Base = 'develop' } | Should -BeNullOrEmpty
        Check @{ Head = 'feature/x'; Base = 'main' } | Should -Match 'Gitflow'
        Check @{ Head = 'ai/x'; Base = 'develop' } | Should -Match 'Promote'
        Check @{ Head = 'release/1.0'; Base = 'main'; Body = '' } | Should -BeNullOrEmpty
        Test-Branch -Head 'anything' -Base 'release/1.0' | Should -BeNullOrEmpty
    }
    It 'only checks the title of automated updates' { Check @{ Body = ''; Bot = $true } | Should -BeNullOrEmpty }
}
